/*
 * Step 1: ESP8266 NodeMCU + MFRC522 RFID Reader Test
 * Reads any 13.56 MHz RFID card/tag and prints its uppercase Hex UID to Serial Monitor.
 * Use this sketch to discover the UID of each student's RFID card during enrollment.
 *
 * Wiring (MFRC522 -> NodeMCU ESP8266):
 *   3.3V -> 3V3 (DO NOT connect to 5V/VIN!)
 *   GND  -> GND
 *   RST  -> D3 (GPIO0)
 *   SDA  -> D8 (GPIO15)
 *   SCK  -> D5 (GPIO14)
 *   MISO -> D6 (GPIO12)
 *   MOSI -> D7 (GPIO13)
 */

#include <SPI.h>
#include <MFRC522.h>

#define SS_PIN  D8
#define RST_PIN D3

MFRC522 mfrc522(SS_PIN, RST_PIN);

void setup() {
  Serial.begin(115200);
  delay(200);
  SPI.begin();
  mfrc522.PCD_Init();
  Serial.println();
  Serial.println(F("=== Step 1: MFRC522 RFID Reader Ready ==="));
  Serial.println(F("Tap an RFID card on the reader..."));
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

  Serial.print(F("Detected RFID Card UID: "));
  Serial.println(uid);

  mfrc522.PICC_HaltA();
  mfrc522.PCD_StopCrypto1();
  delay(1000);
}
