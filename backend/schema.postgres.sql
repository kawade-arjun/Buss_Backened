-- PostgreSQL Schema for Smart Bus Pass and Student Attendance Management System
-- Compatible with Neon, Supabase, Render PostgreSQL, Railway PostgreSQL

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'parent')),
  address TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buses (
  id SERIAL PRIMARY KEY,
  bus_name VARCHAR(120) NOT NULL,
  bus_number VARCHAR(50) NOT NULL UNIQUE,
  route_name VARCHAR(200) NOT NULL,
  route_stops TEXT NOT NULL DEFAULT '',
  driver_name VARCHAR(120) NOT NULL DEFAULT '',
  driver_phone VARCHAR(30) NOT NULL DEFAULT '',
  capacity INTEGER NOT NULL DEFAULT 40,
  device_id VARCHAR(80) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  student_code VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  grade VARCHAR(60) NOT NULL DEFAULT '',
  rfid_uid VARCHAR(64) NOT NULL UNIQUE,
  bus_id INTEGER NOT NULL REFERENCES buses(id) ON DELETE RESTRICT,
  parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  boarding_stop VARCHAR(150) NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  bus_id INTEGER NOT NULL REFERENCES buses(id) ON DELETE RESTRICT,
  route_name VARCHAR(200) NOT NULL,
  attendance_date DATE NOT NULL,
  scan_time VARCHAR(20) NOT NULL,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'PRESENT',
  source VARCHAR(30) NOT NULL DEFAULT 'LIVE_RFID',
  device_id VARCHAR(80) DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_attendance_date UNIQUE (student_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_students_rfid_uid ON students(rfid_uid);
CREATE INDEX IF NOT EXISTS idx_students_bus_id ON students(bus_id);
CREATE INDEX IF NOT EXISTS idx_students_parent_id ON students(parent_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_bus_date ON attendance_records(bus_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance_records(student_id, attendance_date);
