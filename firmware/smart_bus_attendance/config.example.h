#pragma once

// Copy this file to config.h (or create a New Tab named config.h in Arduino IDE)
// and fill in your Wi-Fi & hosted backend details.

// 1. Wi-Fi Credentials (2.4 GHz network required for ESP8266)
#define WIFI_SSID       "YOUR_WIFI_SSID"
#define WIFI_PASSWORD   "YOUR_WIFI_PASSWORD"

// 2. Hosted Backend API URL (no trailing slash)
// For local testing on LAN: "http://192.168.1.50:4000"
// For cloud hosting (Render / Railway): "https://your-backend.onrender.com"
#define API_BASE_URL    "https://your-backend.onrender.com"

// 3. Device Authentication & Bus Assignment
#define DEVICE_API_KEY  "esp8266-bus-device-secret-key-2026"
#define DEVICE_ID       "ESP8266-BUS-01"
#define BUS_NUMBER      "MH-12-SB-4021"

// 4. OLED Display Settings (SSD1306 128x64 I2C)
#define SCREEN_WIDTH    128
#define SCREEN_HEIGHT   64
#define OLED_I2C_ADDR   0x3C  // Change to 0x3D if your OLED module uses 0x3D
