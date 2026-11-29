/*
 * Step 2: ESP8266 + MFRC522 + 0.96" I2C OLED (SSD1306) + Buzzer Integration Test
 * Verifies 128x64 OLED display output (default I2C address 0x3C) and buzzer patterns.
 *
 * Wiring (OLED -> NodeMCU ESP8266):
 *   VCC -> 3V3 (SSD1306 works cleanly on 3.3V!)
 *   GND -> GND
 *   SDA -> D2 (GPIO4)
 *   SCL -> D1 (GPIO5)
 *
 * Wiring (Buzzer & MFRC522):
 *   Buzzer  (+) -> D0 (GPIO16), (-) -> GND
 *   MFRC522     -> Same as Step 1 (3.3V ONLY!)
 *
 * Required Libraries:
 *   - MFRC522 (by GithubCommunity)
 *   - Adafruit SSD1306 (by Adafruit)
 *   - Adafruit GFX Library (by Adafruit)
 */

#include <SPI.h>
#include <Wire.h>
#include <MFRC522.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define SS_PIN        D8
#define RST_PIN       D3
#define BUZZER_PIN    D0

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_RESET    -1
#define OLED_I2C_ADDR 0x3C  // Change to 0x3D if your OLED uses 0x3D

MFRC522 mfrc522(SS_PIN, RST_PIN);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

void beepPattern(int count, int onMs = 130, int offMs = 100) {
  for (int i = 0; i < count; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(onMs);
    digitalWrite(BUZZER_PIN, LOW);
    if (i < count - 1) delay(offMs);
  }
}

void showOled(const String& line1, const String& line2) {
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);

  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println(F("SMARTBUS OLED TEST"));
  display.drawLine(0, 11, 127, 11, SSD1306_WHITE);

  display.setTextSize(1);
  display.setCursor(0, 22);
  display.println(line1);

  display.setTextSize(2);
  display.setCursor(0, 38);
  display.println(line2.substring(0, 10));

  display.display();
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);

  Wire.begin(D2, D1); // SDA = D2 (GPIO4), SCL = D1 (GPIO5)
  if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_I2C_ADDR)) {
    Serial.println(F("SSD1306 OLED allocation failed! Check wiring or 0x3C/0x3D address."));
    while (true) {
      delay(1000);
    }
  }

  showOled("SmartBus Ready", "Tap Card");

  SPI.begin();
  mfrc522.PCD_Init();
  beepPattern(1, 100, 0);
}

void loop() {
  if (!mfrc522.PICC_IsNewCardPresent()) return;
  if (!mfrc522.PICC_ReadCardSerial()) return;

  String uid = "";
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    if (mfrc522.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(mfrc522.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();

  Serial.print(F("Card UID: "));
  Serial.println(uid);

  showOled("Card Detected:", uid);
  beepPattern(1, 150, 0);

  mfrc522.PICC_HaltA();
  mfrc522.PCD_StopCrypto1();
  delay(2000);

  showOled("SmartBus Ready", "Tap Card");
}
