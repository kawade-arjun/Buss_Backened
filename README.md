# IoT-Based Smart Bus Pass and Student Attendance Management System

Complete end-to-end IoT + Full-Stack solution using **ESP8266 NodeMCU**, **MFRC522 RFID Reader**, **0.96" I2C OLED (SSD1306)**, **Buzzer**, **Node.js/Express REST API**, **PostgreSQL / SQLite**, and **React + Tailwind CSS** dashboards for Organization Admins and Parents.

## Folder Structure

- `firmware/` — Step-by-step Arduino IDE sketches (`step1_rfid_test`, `step2_oled_buzzer_test`, `smart_bus_attendance` with SSD1306 OLED & LittleFS offline sync).
- `backend/` — Express REST API (`schema.postgres.sql`, `schema.sqlite.sql`, JWT RBAC, ESP8266 `/scan` & `/sync`, tests).
- `frontend/` — Responsive React + Vite + Tailwind web app (Organization Dashboard + Parent Dashboard + Hardware Scan Simulator).
- `render.yaml` — One-click Render Blueprint for cloud backend + PostgreSQL database.

## Quick Local Run

1. Backend:
   ```bash
   cd backend
   npm install
   npm run migrate
   npm run seed
   npm test
   npm start
   ```
2. Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`.
   - **Organization Admin**: `admin@smartbus.edu` / `Admin@123`
   - **Parent Portal**: `priya.sharma@parent.edu` / `Parent@123`

## Cloud Deployment (No Local PC Required)

1. **PostgreSQL Database**: Create a free PostgreSQL database on **Neon** (`neon.tech`) or **Supabase** (`supabase.com`) and copy `DATABASE_URL`.
2. **Backend API**: Deploy `backend/` on **Render** (`render.com`, Node runtime, `npm install`, `npm start`) with `DATABASE_URL`, `JWT_SECRET`, `DEVICE_API_KEY`, `CORS_ORIGINS`.
3. **Frontend**: Deploy `frontend/` on **Vercel** (`vercel.com`, Vite preset, `VITE_API_BASE_URL=https://your-render-url.onrender.com`).
4. **ESP8266**: Copy `firmware/smart_bus_attendance/config.example.h` to `config.h`, set `WIFI_SSID`, `WIFI_PASSWORD`, `API_BASE_URL`, `DEVICE_API_KEY`, and flash via Arduino IDE.
