import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { computeMonthlySummary } from '../utils/attendanceCalc.js';
import { getCurrentYearMonth, getTodayDateStr, isValidYearMonth } from '../utils/date.js';

const router = Router();
router.use(requireAuth, requireRole('parent'));

function getRecentMonths(count = 12) {
  const currentYm = getCurrentYearMonth();
  const [y, m] = currentYm.split('-').map(Number);
  const list = [];
  for (let i = 0; i < count; i += 1) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    const ym = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    list.push({ value: ym, label });
  }
  return list;
}

// Get ONLY the authenticated parent's own children
router.get('/children', async (req, res, next) => {
  try {
    const result = await query(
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
         b.route_stops,
         b.driver_name,
         b.driver_phone
       FROM students s
       INNER JOIN buses b ON b.id = s.bus_id
       WHERE s.parent_id = $1 AND s.is_active = $2
       ORDER BY s.full_name ASC`,
      [req.user.id, true]
    );

    return res.json({
      children: result.rows,
      available_months: getRecentMonths(12)
    });
  } catch (err) {
    return next(err);
  }
});

// Get monthly & date-wise attendance for a specific child owned by the parent
router.get('/students/:studentId/attendance', async (req, res, next) => {
  try {
    const studentId = Number(req.params.studentId);
    const month = req.query.month && isValidYearMonth(String(req.query.month))
      ? String(req.query.month)
      : getCurrentYearMonth();

    const studentRes = await query(
      `SELECT
         s.id,
         s.student_code,
         s.full_name,
         s.grade,
         s.rfid_uid,
         s.boarding_stop,
         s.parent_id,
         b.bus_name,
         b.bus_number,
         b.route_name,
         b.route_stops,
         b.driver_name,
         b.driver_phone
       FROM students s
       INNER JOIN buses b ON b.id = s.bus_id
       WHERE s.id = $1`,
      [studentId]
    );

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const student = studentRes.rows[0];
    // Strict row-level ownership check: parents must ONLY access their own child's records
    if (Number(student.parent_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Access denied: you can only view attendance for your own child' });
    }

    const [y, m] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const startDate = `${month}-01`;
    const endDate = `${month}-${String(lastDay).padStart(2, '0')}`;

    const attRes = await query(
      `SELECT ar.*, b.bus_name, b.bus_number
       FROM attendance_records ar
       INNER JOIN buses b ON b.id = ar.bus_id
       WHERE ar.student_id = $1 AND ar.attendance_date >= $2 AND ar.attendance_date <= $3
       ORDER BY ar.attendance_date DESC`,
      [studentId, startDate, endDate]
    );

    const summary = computeMonthlySummary(month, attRes.rows, getTodayDateStr());

    return res.json({
      student: {
        id: student.id,
        student_code: student.student_code,
        full_name: student.full_name,
        grade: student.grade,
        rfid_uid: student.rfid_uid,
        boarding_stop: student.boarding_stop,
        bus_name: student.bus_name,
        bus_number: student.bus_number,
        route_name: student.route_name,
        route_stops: student.route_stops,
        driver_name: student.driver_name,
        driver_phone: student.driver_phone
      },
      summary,
      available_months: getRecentMonths(12)
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
