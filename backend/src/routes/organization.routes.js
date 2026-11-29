import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { computeMonthlySummary } from '../utils/attendanceCalc.js';
import {
  getCurrentYearMonth,
  getTodayDateStr,
  isValidDateStr,
  isValidYearMonth,
  normalizeDateStr,
  normalizeRfidUid
} from '../utils/date.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

function getMonthBounds(yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    startDate: `${yearMonth}-01`,
    endDate: `${yearMonth}-${String(lastDay).padStart(2, '0')}`
  };
}

// Organization overview: total buses, total students, bus-wise counts, today's stats, recent scans
router.get('/overview', async (_req, res, next) => {
  try {
    const todayStr = getTodayDateStr();

    const busRes = await query(
      `SELECT
         b.id,
         b.bus_name,
         b.bus_number,
         b.route_name,
         b.route_stops,
         b.driver_name,
         b.driver_phone,
         b.capacity,
         b.device_id,
         COUNT(DISTINCT CASE WHEN s.is_active = $1 THEN s.id END) AS student_count,
         COUNT(DISTINCT CASE WHEN ar.attendance_date = $2 THEN ar.student_id END) AS today_present_count
       FROM buses b
       LEFT JOIN students s ON s.bus_id = b.id
       LEFT JOIN attendance_records ar ON ar.bus_id = b.id AND ar.attendance_date = $2
       GROUP BY b.id
       ORDER BY b.id ASC`,
      [true, todayStr]
    );

    const totalStudentsRes = await query(
      'SELECT COUNT(*) AS cnt FROM students WHERE is_active = $1',
      [true]
    );
    const totalStudents = Number(totalStudentsRes.rows[0]?.cnt || 0);

    const todayPresentRes = await query(
      `SELECT COUNT(DISTINCT ar.student_id) AS cnt
       FROM attendance_records ar
       INNER JOIN students s ON s.id = ar.student_id
       WHERE ar.attendance_date = $1 AND s.is_active = $2`,
      [todayStr, true]
    );
    const todayPresent = Number(todayPresentRes.rows[0]?.cnt || 0);
    const todayAbsent = Math.max(0, totalStudents - todayPresent);
    const todayRate = totalStudents > 0 ? Number(((todayPresent / totalStudents) * 100).toFixed(1)) : 0;

    const recentRes = await query(
      `SELECT
         ar.id,
         ar.attendance_date,
         ar.scan_time,
         ar.source,
         ar.route_name,
         s.id AS student_id,
         s.full_name AS student_name,
         s.student_code,
         s.rfid_uid,
         b.bus_name,
         b.bus_number
       FROM attendance_records ar
       INNER JOIN students s ON s.id = ar.student_id
       INNER JOIN buses b ON b.id = ar.bus_id
       ORDER BY ar.attendance_date DESC, ar.scan_time DESC, ar.id DESC
       LIMIT 15`
    );

    const buses = busRes.rows.map((b) => ({
      ...b,
      student_count: Number(b.student_count || 0),
      today_present_count: Number(b.today_present_count || 0)
    }));

    return res.json({
      stats: {
        total_buses: buses.length,
        total_students: totalStudents,
        today_date: todayStr,
        today_present: todayPresent,
        today_absent: todayAbsent,
        today_attendance_rate: todayRate
      },
      buses,
      recent_scans: recentRes.rows.map((r) => ({
        ...r,
        attendance_date: normalizeDateStr(r.attendance_date)
      }))
    });
  } catch (err) {
    return next(err);
  }
});

// Date-wise and route-wise / bus-wise attendance (Present and Absent lists)
router.get('/attendance', async (req, res, next) => {
  try {
    const dateParam = req.query.date && isValidDateStr(String(req.query.date))
      ? String(req.query.date)
      : getTodayDateStr();
    const busIdParam = req.query.bus_id ? Number(req.query.bus_id) : null;
    const routeParam = req.query.route ? String(req.query.route).trim() : '';

    const filters = ['s.is_active = $1'];
    const params = [true];

    if (busIdParam) {
      params.push(busIdParam);
      filters.push(`b.id = $${params.length}`);
    }
    if (routeParam) {
      params.push(routeParam);
      filters.push(`b.route_name = $${params.length}`);
    }

    const studentsRes = await query(
      `SELECT
         s.id,
         s.student_code,
         s.full_name,
         s.grade,
         s.rfid_uid,
         s.boarding_stop,
         b.id AS bus_id,
         b.bus_name,
         b.bus_number,
         b.route_name,
         u.full_name AS parent_name,
         u.phone AS parent_phone
       FROM students s
       INNER JOIN buses b ON b.id = s.bus_id
       INNER JOIN users u ON u.id = s.parent_id
       WHERE ${filters.join(' AND ')}
       ORDER BY s.full_name ASC`,
      params
    );

    const attendanceRes = await query(
      `SELECT ar.*, b.bus_name, b.bus_number
       FROM attendance_records ar
       INNER JOIN buses b ON b.id = ar.bus_id
       WHERE ar.attendance_date = $1`,
      [dateParam]
    );

    const attendanceByStudent = new Map();
    for (const row of attendanceRes.rows) {
      attendanceByStudent.set(row.student_id, row);
    }

    const presentStudents = [];
    const absentStudents = [];

    for (const st of studentsRes.rows) {
      const rec = attendanceByStudent.get(st.id);
      if (rec) {
        presentStudents.push({
          ...st,
          status: 'PRESENT',
          scan_time: rec.scan_time,
          scanned_bus_number: rec.bus_number,
          scanned_bus_name: rec.bus_name,
          scanned_route: rec.route_name,
          source: rec.source
        });
      } else {
        absentStudents.push({
          ...st,
          status: 'ABSENT'
        });
      }
    }

    const routesRes = await query('SELECT DISTINCT route_name FROM buses ORDER BY route_name ASC');

    const total = studentsRes.rows.length;
    const presentCount = presentStudents.length;
    const absentCount = absentStudents.length;

    return res.json({
      date: dateParam,
      summary: {
        total_students: total,
        present_count: presentCount,
        absent_count: absentCount,
        attendance_rate: total > 0 ? Number(((presentCount / total) * 100).toFixed(1)) : 0
      },
      routes: routesRes.rows.map((r) => r.route_name),
      present_students: presentStudents,
      absent_students: absentStudents
    });
  } catch (err) {
    return next(err);
  }
});

// Searchable student directory
router.get('/students', async (req, res, next) => {
  try {
    const search = req.query.search ? String(req.query.search).trim() : '';
    const busId = req.query.bus_id ? Number(req.query.bus_id) : null;
    const currentMonth = getCurrentYearMonth();
    const { startDate, endDate } = getMonthBounds(currentMonth);

    const filters = ['s.is_active = $1'];
    const params = [true, startDate, endDate];

    if (busId) {
      params.push(busId);
      filters.push(`s.bus_id = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      filters.push(
        `(LOWER(s.full_name) LIKE LOWER($${idx}) OR LOWER(s.student_code) LIKE LOWER($${idx}) OR LOWER(s.rfid_uid) LIKE LOWER($${idx}) OR LOWER(b.bus_number) LIKE LOWER($${idx}) OR LOWER(b.route_name) LIKE LOWER($${idx}) OR LOWER(u.full_name) LIKE LOWER($${idx}))`
      );
    }

    const resRows = await query(
      `SELECT
         s.id,
         s.student_code,
         s.full_name,
         s.grade,
         s.rfid_uid,
         s.boarding_stop,
         b.id AS bus_id,
         b.bus_name,
         b.bus_number,
         b.route_name,
         u.id AS parent_id,
         u.full_name AS parent_name,
         u.phone AS parent_phone,
         u.email AS parent_email,
         COUNT(ar.id) AS month_present_days
       FROM students s
       INNER JOIN buses b ON b.id = s.bus_id
       INNER JOIN users u ON u.id = s.parent_id
       LEFT JOIN attendance_records ar
         ON ar.student_id = s.id
         AND ar.attendance_date >= $2
         AND ar.attendance_date <= $3
       WHERE ${filters.join(' AND ')}
       GROUP BY s.id, b.id, u.id
       ORDER BY s.full_name ASC`,
      params
    );

    const todayStr = getTodayDateStr();
    const students = resRows.rows.map((r) => {
      const dummySummary = computeMonthlySummary(currentMonth, [], todayStr);
      const presentDays = Number(r.month_present_days || 0);
      const workingDays = dummySummary.total_working_days;
      const pct = workingDays > 0 ? Number(((Math.min(presentDays, workingDays) / workingDays) * 100).toFixed(1)) : 0;
      return {
        ...r,
        month_present_days: presentDays,
        month_working_days: workingDays,
        month_attendance_percentage: pct
      };
    });

    return res.json({ students, month: currentMonth });
  } catch (err) {
    return next(err);
  }
});

// Clickable student profile with parent info, RFID UID, bus/route, and monthly percentage
router.get('/students/:id', async (req, res, next) => {
  try {
    const studentId = Number(req.params.id);
    const month = req.query.month && isValidYearMonth(String(req.query.month))
      ? String(req.query.month)
      : getCurrentYearMonth();

    const studentRes = await query(
      `SELECT
         s.*,
         b.bus_name,
         b.bus_number,
         b.route_name,
         b.route_stops,
         b.driver_name,
         b.driver_phone,
         u.full_name AS parent_name,
         u.email AS parent_email,
         u.phone AS parent_phone,
         u.address AS parent_address
       FROM students s
       INNER JOIN buses b ON b.id = s.bus_id
       INNER JOIN users u ON u.id = s.parent_id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const { startDate, endDate } = getMonthBounds(month);
    const attRes = await query(
      `SELECT ar.*, b.bus_name, b.bus_number
       FROM attendance_records ar
       INNER JOIN buses b ON b.id = ar.bus_id
       WHERE ar.student_id = $1 AND ar.attendance_date >= $2 AND ar.attendance_date <= $3
       ORDER BY ar.attendance_date DESC`,
      [studentId, startDate, endDate]
    );

    const monthlySummary = computeMonthlySummary(month, attRes.rows, getTodayDateStr());
    const st = studentRes.rows[0];

    return res.json({
      student: {
        id: st.id,
        student_code: st.student_code,
        full_name: st.full_name,
        grade: st.grade,
        rfid_uid: st.rfid_uid,
        boarding_stop: st.boarding_stop,
        is_active: Boolean(st.is_active),
        bus: {
          id: st.bus_id,
          bus_name: st.bus_name,
          bus_number: st.bus_number,
          route_name: st.route_name,
          route_stops: st.route_stops,
          driver_name: st.driver_name,
          driver_phone: st.driver_phone
        },
        parent: {
          id: st.parent_id,
          full_name: st.parent_name,
          email: st.parent_email,
          phone: st.parent_phone,
          address: st.parent_address
        }
      },
      monthly_summary: monthlySummary
    });
  } catch (err) {
    return next(err);
  }
});

// List parents for student creation form
router.get('/parents', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, full_name, email, phone, address
       FROM users
       WHERE role = 'parent'
       ORDER BY full_name ASC`
    );
    return res.json({ parents: result.rows });
  } catch (err) {
    return next(err);
  }
});

// Add a new bus and route
router.post('/buses', async (req, res, next) => {
  try {
    const { bus_name, bus_number, route_name, route_stops, driver_name, driver_phone, capacity, device_id } = req.body || {};
    if (!bus_name || !bus_number || !route_name) {
      return res.status(400).json({ error: 'bus_name, bus_number, and route_name are required' });
    }

    const insertRes = await query(
      `INSERT INTO buses (bus_name, bus_number, route_name, route_stops, driver_name, driver_phone, capacity, device_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        String(bus_name).trim(),
        String(bus_number).trim().toUpperCase(),
        String(route_name).trim(),
        String(route_stops || '').trim(),
        String(driver_name || '').trim(),
        String(driver_phone || '').trim(),
        Number(capacity || 40),
        device_id ? String(device_id).trim() : null
      ]
    );

    return res.status(201).json({ bus: insertRes.rows[0] });
  } catch (err) {
    if (String(err.message).toLowerCase().includes('unique')) {
      return res.status(409).json({ error: 'Bus number or Device ID already exists' });
    }
    return next(err);
  }
});

// Add a new student (with existing parent_id or inline parent creation)
router.post('/students', async (req, res, next) => {
  try {
    const {
      student_code,
      full_name,
      grade,
      rfid_uid,
      bus_id,
      boarding_stop,
      parent_id,
      new_parent
    } = req.body || {};

    const normalizedUid = normalizeRfidUid(rfid_uid);
    if (!student_code || !full_name || !normalizedUid || !bus_id) {
      return res.status(400).json({ error: 'student_code, full_name, rfid_uid, and bus_id are required' });
    }

    let resolvedParentId = parent_id ? Number(parent_id) : null;
    if (!resolvedParentId && new_parent) {
      const { email, password, full_name: pName, phone, address } = new_parent;
      if (!email || !pName || !phone) {
        return res.status(400).json({ error: 'New parent requires full_name, email, and phone' });
      }
      const pEmail = String(email).trim().toLowerCase();
      const existingParent = await query('SELECT id FROM users WHERE LOWER(email) = $1', [pEmail]);
      if (existingParent.rows.length > 0) {
        resolvedParentId = existingParent.rows[0].id;
      } else {
        const hash = await bcrypt.hash(password || 'Parent@123', 10);
        const createdParent = await query(
          `INSERT INTO users (email, password_hash, full_name, phone, role, address)
           VALUES ($1, $2, $3, $4, 'parent', $5) RETURNING id`,
          [pEmail, hash, String(pName).trim(), String(phone).trim(), String(address || '').trim()]
        );
        resolvedParentId = createdParent.rows[0].id;
      }
    }

    if (!resolvedParentId) {
      return res.status(400).json({ error: 'Either parent_id or new_parent details must be provided' });
    }

    const insertRes = await query(
      `INSERT INTO students (student_code, full_name, grade, rfid_uid, bus_id, parent_id, boarding_stop, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        String(student_code).trim().toUpperCase(),
        String(full_name).trim(),
        String(grade || '').trim(),
        normalizedUid,
        Number(bus_id),
        resolvedParentId,
        String(boarding_stop || '').trim(),
        true
      ]
    );

    return res.status(201).json({ student: insertRes.rows[0] });
  } catch (err) {
    if (String(err.message).toLowerCase().includes('unique')) {
      return res.status(409).json({ error: 'Student code or RFID UID is already registered' });
    }
    return next(err);
  }
});

export default router;
