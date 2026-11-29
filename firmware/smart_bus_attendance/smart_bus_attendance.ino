/*
 * Step 3 (Production): Smart Bus Pass & Student Attendance System — ESP8266 + I2C OLED Firmware
 *
 * Hardware:
 *  - ESP8266 NodeMCU (ESP-12E)
 *  - MFRC522 RFID Reader (SPI, 3.3V ONLY)
 *  - 0.96" I2C OLED Display SSD1306 128x64 (SDA -> D2, SCL -> D1, VCC -> 3V3)
 *  - Piezo Buzzer (D0 / GPIO16)
 *
 * Features:
 *  - Connects to Wi-Fi with automatic reconnect
 *  - Syncs NTP time for accurate offline timestamps
 *  - Reads MFRC522 RFID card UID and sends HTTP/HTTPS POST to /api/attendance/scan
 *  - Displays clear feedback on 128x64 OLED & Buzzer:
 *      * Valid scan:     "Welcome [Name]" / "Attendance Marked" + 1 short beep
 *      * Invalid card:   "Invalid Card"   / "Access Denied"     + 3 short beeps
 *      * Duplicate scan: "Already Marked" / "[Student Name]"    + 2 short beeps
 *      * Network error:  "Network Error"  / "Saved Offline"     + LittleFS queue
 *  - Automatically syncs offline scans via /api/attendance/sync when connectivity returns
 *
 * Required Arduino Libraries (install via Library Manager):
 *  - MFRC522 (by GithubCommunity)
 *  - Adafruit SSD1306 (by Adafruit)
 *  - Adafruit GFX Library (by Adafruit)
 *  - ArduinoJson (v7.x by Benoit Blanchon)
 */

#include <Arduino.h>
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecure.h>
#include <SPI.h>
#include <Wire.h>
#include <LittleFS.h>
#include <time.h>
#include <MFRC522.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <ArduinoJson.h>
#include "config.h"

#define SS_PIN     D8
#define RST_PIN    D3
#define BUZZER_PIN D0
#define OLED_RESET -1

#define OFFLINE_QUEUE_PATH "/offline_queue.jsonl"
#define SYNC_INTERVAL_MS   30000UL
#define WIFI_RETRY_MS      15000UL

MFRC522 mfrc522(SS_PIN, RST_PIN);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

unsigned long lastSyncAttempt = 0;
unsigned long lastWifiAttempt = 0;
bool timeSynced = false;

void beepPattern(int count, int onMs = 140, int offMs = 110) {
  for (int i = 0; i < count; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(onMs);
    digitalWrite(BUZZER_PIN, LOW);
    if (i < count - 1) delay(offMs);
  }
}

void drawTopBar(const String& statusBadge) {
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 2);
  display.print(F("SMARTBUS"));
  display.setCursor(78, 2);
  display.print(statusBadge);
  display.drawLine(0, 13, 127, 13, SSD1306_WHITE);
}

void showOled(const String& line1, const String& line2, const String& footer = "") {
  display.clearDisplay();
  String netBadge = (WiFi.status() == WL_CONNECTED) ? "ONLINE" : "OFFLINE";
  drawTopBar(netBadge);

  display.setTextColor(SSD1306_WHITE);

  // Main headline (line1)
  if (line1.length() <= 10) {
    display.setTextSize(2);
    display.setCursor(0, 18);
  } else {
    display.setTextSize(1);
    display.setCursor(0, 20);
  }
  display.println(line1);

  // Secondary message (line2)
  display.setTextSize(1);
  display.setCursor(0, 38);
  display.println(line2);

  // Footer info (bus number or UID)
  display.setTextSize(1);
  display.setCursor(0, 54);
  if (footer.length() > 0) {
    display.print(footer);
  } else {
    display.print(F("Bus: "));
    display.print(BUS_NUMBER);
  }

  display.display();
}

void showIdleScreen() {
  showOled("Tap Card", "Ready to scan RFID...", String("Bus: ") + BUS_NUMBER);
}

String getIsoTimestamp() {
  time_t now = time(nullptr);
  if (now < 1700000000) {
    return ""; // NTP not synced yet
  }
  struct tm* t = gmtime(&now);
  char buf[32];
  snprintf(buf, sizeof(buf), "%04d-%02d-%02dT%02d:%02d:%02dZ",
           t->tm_year + 1900, t->tm_mon + 1, t->tm_mday,
           t->tm_hour, t->tm_min, t->tm_sec);
  return String(buf);
}

void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print(F("Connecting to Wi-Fi"));
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 10000) {
    delay(400);
    Serial.print('.');
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print(F("Wi-Fi Connected. IP: "));
    Serial.println(WiFi.localIP());
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    timeSynced = true;
  } else {
    Serial.println(F("Wi-Fi offline; continuing with local LittleFS queue."));
  }
}

bool queueOfflineScan(const String& uid) {
  File file = LittleFS.open(OFFLINE_QUEUE_PATH, "a");
  if (!file) {
    Serial.println(F("Failed to open offline queue file"));
    return false;
  }
  JsonDocument doc;
  doc["rfid_uid"] = uid;
  doc["bus_number"] = BUS_NUMBER;
  doc["device_id"] = DEVICE_ID;
  String ts = getIsoTimestamp();
  if (ts.length() > 0) {
    doc["scanned_at"] = ts;
  }
  serializeJson(doc, file);
  file.println();
  file.close();
  Serial.println(F("Queued scan to LittleFS for later sync."));
  return true;
}

bool beginHttpRequest(HTTPClient& http, WiFiClient& plainClient, WiFiClientSecure& secureClient, const String& url) {
  if (url.startsWith("https://")) {
    // Note: For strict production verification, call secureClient.setTrustAnchors(...)
    secureClient.setInsecure();
    return http.begin(secureClient, url);
  }
  return http.begin(plainClient, url);
}

void syncOfflineQueue() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (!LittleFS.exists(OFFLINE_QUEUE_PATH)) return;

  File file = LittleFS.open(OFFLINE_QUEUE_PATH, "r");
  if (!file || file.size() == 0) {
    if (file) file.close();
    return;
  }

  JsonDocument payload;
  payload["device_id"] = DEVICE_ID;
  payload["bus_number"] = BUS_NUMBER;
  JsonArray records = payload["records"].to<JsonArray>();

  int count = 0;
  while (file.available() && count < 30) {
    String line = file.readStringUntil('\n');
    line.trim();
    if (line.length() == 0) continue;
    JsonDocument itemDoc;
    if (deserializeJson(itemDoc, line) == DeserializationError::Ok) {
      records.add(itemDoc.as<JsonObject>());
      count++;
    }
  }
  file.close();

  if (count == 0) {
    LittleFS.remove(OFFLINE_QUEUE_PATH);
    return;
  }

  String body;
  serializeJson(payload, body);

  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  String syncUrl = String(API_BASE_URL) + "/api/attendance/sync";

  if (!beginHttpRequest(http, plainClient, secureClient, syncUrl)) {
    return;
  }
  http.setTimeout(10000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_API_KEY);

  int httpCode = http.POST(body);
  String resp = http.getString();
  http.end();

  if (httpCode >= 200 && httpCode < 300) {
    Serial.print(F("Offline queue synced successfully: "));
    Serial.println(resp);
    LittleFS.remove(OFFLINE_QUEUE_PATH);
  } else {
    Serial.printf("Offline sync deferred (HTTP %d)\n", httpCode);
  }
}

void sendScanToServer(const String& uid) {
  if (WiFi.status() != WL_CONNECTED) {
    queueOfflineScan(uid);
    showOled("Network Error", "Saved Offline", "UID: " + uid);
    beepPattern(2, 220, 120);
    delay(1800);
    showIdleScreen();
    return;
  }

  JsonDocument reqDoc;
  reqDoc["rfid_uid"] = uid;
  reqDoc["device_id"] = DEVICE_ID;
  reqDoc["bus_number"] = BUS_NUMBER;
  String ts = getIsoTimestamp();
  if (ts.length() > 0) {
    reqDoc["scanned_at"] = ts;
  }

  String payload;
  serializeJson(reqDoc, payload);

  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  String scanUrl = String(API_BASE_URL) + "/api/attendance/scan";

  if (!beginHttpRequest(http, plainClient, secureClient, scanUrl)) {
    queueOfflineScan(uid);
    showOled("Network Error", "Saved Offline", "UID: " + uid);
    beepPattern(2, 220, 120);
    delay(1800);
    showIdleScreen();
    return;
  }

  http.setTimeout(8000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_API_KEY);

  int httpCode = http.POST(payload);
  String responseBody = http.getString();
  http.end();

  if (httpCode <= 0) {
    queueOfflineScan(uid);
    showOled("Network Error", "Saved Offline", "UID: " + uid);
    beepPattern(2, 220, 120);
    delay(1800);
    showIdleScreen();
    return;
  }

  JsonDocument respDoc;
  DeserializationError jsonErr = deserializeJson(respDoc, responseBody);
  if (jsonErr) {
    showOled("Server Error", "Try Again", "HTTP " + String(httpCode));
    beepPattern(3, 120, 100);
    delay(1800);
    showIdleScreen();
    return;
  }

  String status = respDoc["status"] | "";
  String line1 = respDoc["lcd_line1"] | "";
  String line2 = respDoc["lcd_line2"] | "";
  String scanTime = respDoc["scan_time"] | "";

  if (status == "MARKED") {
    showOled(line1, line2, scanTime.length() > 0 ? "Time: " + scanTime : "");
    beepPattern(1, 160, 0); // 1 short beep
  } else if (status == "ALREADY_MARKED") {
    showOled(line1, line2, scanTime.length() > 0 ? "Marked @ " + scanTime : "");
    beepPattern(2, 130, 100); // 2 short beeps
  } else if (status == "INVALID_CARD") {
    showOled("Invalid Card", "Access Denied", "UID: " + uid);
    beepPattern(3, 120, 100); // 3 short beeps
  } else {
    showOled("Network Error", "Saved Offline", "UID: " + uid);
    queueOfflineScan(uid);
    beepPattern(2, 220, 120);
  }

  delay(2200);
  showIdleScreen();
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);

  Wire.begin(D2, D1); // SDA = D2 (GPIO4), SCL = D1 (GPIO5)
  if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_I2C_ADDR)) {
    Serial.println(F("SSD1306 OLED init failed! Check wiring or 0x3C/0x3D."));
    while (true) {
      delay(1000);
    }
  }

  showOled("Booting...", "Connecting Wi-Fi");

  if (!LittleFS.begin()) {
    Serial.println(F("LittleFS mount failed, formatting..."));
    LittleFS.format();
    LittleFS.begin();
  }

  SPI.begin();
  mfrc522.PCD_Init();

  connectWifi();
  syncOfflineQueue();
  showIdleScreen();
}

void loop() {
  unsigned long now = millis();

  if (WiFi.status() != WL_CONNECTED && now - lastWifiAttempt > WIFI_RETRY_MS) {
    lastWifiAttempt = now;
    connectWifi();
    showIdleScreen();
  }

  if (WiFi.status() == WL_CONNECTED && now - lastSyncAttempt > SYNC_INTERVAL_MS) {
    lastSyncAttempt = now;
    syncOfflineQueue();
  }

  if (!mfrc522.PICC_IsNewCardPresent()) return;
  if (!mfrc522.PICC_ReadCardSerial()) return;

  String uid = "";
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    if (mfrc522.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(mfrc522.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();

  Serial.print(F("Scanned UID: "));
  Serial.println(uid);
  showOled("Verifying...", "Checking RFID pass", "UID: " + uid);

  sendScanToServer(uid);

  mfrc522.PICC_HaltA();
  mfrc522.PCD_StopCrypto1();
}
