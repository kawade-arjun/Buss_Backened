import bcrypt from 'bcryptjs';
import { query, runSchema, closeDb, getDialect } from './index.js';
import { getTodayDateStr } from '../utils/date.js';
import { getMonthWorkingDates } from '../utils/attendanceCalc.js';

function shiftYearMonth(ym, deltaMonths) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

export async function seedDatabase({ forceReset = false } = {}) {
  await runSchema();

  const existing = await query('SELECT COUNT(*) AS cnt FROM users');
  const userCount = Number(existing.rows[0]?.cnt || 0);
  if (userCount > 0 && !forceReset) {
    return { seeded: false, message: 'Database already contains data.' };
  }

  if (forceReset) {
    await query('DELETE FROM attendance_records');
    await query('DELETE FROM students');
    await query('DELETE FROM buses');
    await query('DELETE FROM users');
  }

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const parentHash = await bcrypt.hash('Parent@123', 10);

  const adminRes = await query(
    `INSERT INTO users (email, password_hash, full_name, phone, role, address)
     VALUES ($1, $2, $3, $4, 'admin', $5) RETURNING id`,
    ['admin@smartbus.edu', adminHash, 'Transport Administrator', '+91-98200-10001', 'Main Campus Transport Office']
  );
  const _adminId = adminRes.rows[0].id;

  const parentDefs = [
    { email: 'priya.sharma@parent.edu', full_name: 'Priya Sharma', phone: '+91-98220-34110', address: 'Flat 402, Karve Nagar, Pune' },
    { email: 'rajesh.patel@parent.edu', full_name: 'Rajesh Patel', phone: '+91-98220-45221', address: 'B-12, Balewadi High Street, Pune' },
    { email: 'meera.nair@parent.edu', full_name: 'Meera Nair', phone: '+91-98220-56332', address: '204, Viman Nagar Lane 4, Pune' },
    { email: 'vikram.deshmukh@parent.edu', full_name: 'Vikram Deshmukh', phone: '+91-98220-67443', address: '18, Paud Road, Kothrud, Pune' },
    { email: 'sunita.kulkarni@parent.edu', full_name: 'Sunita Kulkarni', phone: '+91-98220-78554', address: '9, Baner Road, Pune' }
  ];

  const parentIds = {};
  for (const p of parentDefs) {
    const r = await query(
      `INSERT INTO users (email, password_hash, full_name, phone, role, address)
       VALUES ($1, $2, $3, $4, 'parent', $5) RETURNING id`,
      [p.email, parentHash, p.full_name, p.phone, p.address]
    );
    parentIds[p.email] = r.rows[0].id;
  }

  const busDefs = [
    {
      bus_name: 'Sunrise Express 01',
      bus_number: 'MH-12-SB-4021',
      route_name: 'Route A - Kothrud to Campus',
      route_stops: 'Kothrud Depot -> Paud Road -> Karve Nagar -> Deccan -> Main Campus',
      driver_name: 'Ramesh Jadhav',
      driver_phone: '+91-97650-11223',
      capacity: 40,
      device_id: 'ESP8266-BUS-01'
    },
    {
      bus_name: 'Horizon Shuttle 02',
      bus_number: 'MH-12-SB-5189',
      route_name: 'Route B - Baner to Campus',
      route_stops: 'Balewadi -> Baner Phata -> University Circle -> Main Campus',
      driver_name: 'Suresh Pawar',
      driver_phone: '+91-97650-22334',
      capacity: 36,
      device_id: 'ESP8266-BUS-02'
    },
    {
      bus_name: 'Pioneer Cruiser 03',
      bus_number: 'MH-12-SB-6742',
      route_name: 'Route C - Viman Nagar to Campus',
      route_stops: 'Viman Nagar -> Kalyani Nagar -> Koregaon Park -> Main Campus',
      driver_name: 'Mahesh Shinde',
      driver_phone: '+91-97650-33445',
      capacity: 32,
      device_id: 'ESP8266-BUS-03'
    }
  ];

  const busIds = {};
  for (const b of busDefs) {
    const r = await query(
      `INSERT INTO buses (bus_name, bus_number, route_name, route_stops, driver_name, driver_phone, capacity, device_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [b.bus_name, b.bus_number, b.route_name, b.route_stops, b.driver_name, b.driver_phone, b.capacity, b.device_id]
    );
    busIds[b.bus_number] = { id: r.rows[0].id, ...b };
  }

  const studentDefs = [
    { student_code: 'STU-2026-001', full_name: 'Aarav Sharma', grade: 'Grade 8 - A', rfid_uid: 'A3B4C5D6', bus_number: 'MH-12-SB-4021', parent_email: 'priya.sharma@parent.edu', boarding_stop: 'Karve Nagar' },
    { student_code: 'STU-2026-002', full_name: 'Diya Sharma', grade: 'Grade 5 - B', rfid_uid: '1B2C3D4E', bus_number: 'MH-12-SB-4021', parent_email: 'priya.sharma@parent.edu', boarding_stop: 'Karve Nagar' },
    { student_code: 'STU-2026-003', full_name: 'Kabir Deshmukh', grade: 'Grade 9 - A', rfid_uid: '9F8E7D6C', bus_number: 'MH-12-SB-4021', parent_email: 'vikram.deshmukh@parent.edu', boarding_stop: 'Paud Road' },
    { student_code: 'STU-2026-004', full_name: 'Vivaan Patel', grade: 'Grade 7 - C', rfid_uid: '4A5B6C7D', bus_number: 'MH-12-SB-5189', parent_email: 'rajesh.patel@parent.edu', boarding_stop: 'Balewadi' },
    { student_code: 'STU-2026-005', full_name: 'Ishaan Kulkarni', grade: 'Grade 10 - A', rfid_uid: 'C1D2E3F4', bus_number: 'MH-12-SB-5189', parent_email: 'sunita.kulkarni@parent.edu', boarding_stop: 'Baner Phata' },
    { student_code: 'STU-2026-006', full_name: 'Ananya Nair', grade: 'Grade 6 - B', rfid_uid: '778899AA', bus_number: 'MH-12-SB-6742', parent_email: 'meera.nair@parent.edu', boarding_stop: 'Viman Nagar' },
    { student_code: 'STU-2026-007', full_name: 'Rohan Joshi', grade: 'Grade 8 - B', rfid_uid: '5E6F7A8B', bus_number: 'MH-12-SB-6742', parent_email: 'meera.nair@parent.edu', boarding_stop: 'Kalyani Nagar' },
    { student_code: 'STU-2026-008', full_name: 'Sneha Verma', grade: 'Grade 9 - B', rfid_uid: 'D4C3B2A1', bus_number: 'MH-12-SB-4021', parent_email: 'vikram.deshmukh@parent.edu', boarding_stop: 'Deccan' }
  ];

  const seededStudents = [];
  for (const s of studentDefs) {
    const bus = busIds[s.bus_number];
    const parentId = parentIds[s.parent_email];
    const r = await query(
      `INSERT INTO students (student_code, full_name, grade, rfid_uid, bus_id, parent_id, boarding_stop, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [s.student_code, s.full_name, s.grade, s.rfid_uid, bus.id, parentId, s.boarding_stop, true]
    );
    seededStudents.push({ id: r.rows[0].id, ...s, bus });
  }

  // Generate 3 months of realistic historical attendance (excluding today for some students so live scan demo works immediately)
  const todayStr = getTodayDateStr();
  const currentYm = todayStr.slice(0, 7);
  const months = [shiftYearMonth(currentYm, -2), shiftYearMonth(currentYm, -1), currentYm];

  for (const ym of months) {
    const workingDates = getMonthWorkingDates(ym, todayStr);
    for (let dIdx = 0; dIdx < workingDates.length; dIdx += 1) {
      const dateStr = workingDates[dIdx];
      for (let sIdx = 0; sIdx < seededStudents.length; sIdx += 1) {
        const st = seededStudents[sIdx];
        // On today's date, mark only half of the students so live RFID scan testing shows real transitions
        if (dateStr === todayStr && sIdx % 2 === 0) {
          continue;
        }
        // Deterministic realistic absence pattern (~85-95% attendance)
        const pattern = (dIdx * 7 + sIdx * 3) % 11;
        if (pattern === 0) continue;

        const minute = 5 + ((sIdx * 3 + dIdx) % 25);
        const second = 10 + ((sIdx * 11 + dIdx * 5) % 45);
        const scanTime = `07:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
        const scannedAt = `${dateStr}T${scanTime}+05:30`;

        await query(
          `INSERT INTO attendance_records (student_id, bus_id, route_name, attendance_date, scan_time, scanned_at, status, source, device_id)
           VALUES ($1, $2, $3, $4, $5, $6, 'PRESENT', 'LIVE_RFID', $7)`,
          [st.id, st.bus.id, st.bus.route_name, dateStr, scanTime, scannedAt, st.bus.device_id]
        );
      }
    }
  }

  return { seeded: true, dialect: getDialect(), students: seededStudents.length, buses: busDefs.length };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const forceReset = process.argv.includes('--reset');
  seedDatabase({ forceReset })
    .then(async (res) => {
      console.log('Seed result:', res);
      await closeDb();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await closeDb();
      process.exit(1);
    });
}
