import { Router } from 'express';
import { query } from '../db/index.js';
import { requireDeviceOrAdmin } from '../middleware/auth.js';
import { formatDateTimeInTz, normalizeDateStr, normalizeRfidUid } from '../utils/date.js';

const router = Router();

async function resolveBus(busNumber, deviceId, fallbackBus) {
  if (deviceId) {
    const res = await query('SELECT * FROM buses WHERE device_id = $1', [String(deviceId).trim()]);
    if (res.rows.length > 0) return res.rows[0];
  }
  if (busNumber) {
    const res = await query('SELECT * FROM buses WHERE bus_number = $1', [String(busNumber).trim()]);
    if (res.rows.length > 0) return res.rows[0];
  }
  return fallbackBus;
}

async function processSingleScan({ rfid_uid, bus_number, device_id, scanned_at, source = 'LIVE_RFID' }) {
  const uid = normalizeRfidUid(rfid_uid);
  if (!uid) {
    return {
      httpStatus: 400,
      payload: {
        status: 'INVALID_REQUEST',
        code: 'MISSING_UID',
        error: 'rfid_uid is required',
        lcd_line1: 'Read Error',
        lcd_line2: 'Scan Again'
      }
    };
  }

  const studentRes = await query(
    `SELECT s.*, b.bus_name, b.bus_number AS assigned_bus_number, b.route_name AS assigned_route_name, b.device_id AS assigned_device_id
     FROM students s
     INNER JOIN buses b ON b.id = s.bus_id
     WHERE s.rfid_uid = $1 AND s.is_active = $2`,
    [uid, true]
  );

  if (studentRes.rows.length === 0) {
    return {
      httpStatus: 404,
      payload: {
        status: 'INVALID_CARD',
        code: 'INVALID_CARD',
        rfid_uid: uid,
        message: 'Unregistered RFID card. Attendance not recorded.',
        lcd_line1: 'Invalid Card',
        lcd_line2: 'Access Denied'
      }
    };
  }

  const student = studentRes.rows[0];
  const fallbackBus = {
    id: student.bus_id,
    bus_name: student.bus_name,
    bus_number: student.assigned_bus_number,
    route_name: student.assigned_route_name,
    device_id: student.assigned_device_id
  };
  const activeBus = await resolveBus(bus_number, device_id, fallbackBus);

  const dtInfo = formatDateTimeInTz(scanned_at || new Date());
  const existingRes = await query(
    `SELECT id, attendance_date, scan_time, route_name
     FROM attendance_records
     WHERE student_id = $1 AND attendance_date = $2`,
    [student.id, dtInfo.date]
  );

  const firstName = student.full_name.split(/\s+/)[0] || student.full_name;

  if (existingRes.rows.length > 0) {
    const existing = existingRes.rows[0];
    return {
      httpStatus: 200,
      payload: {
        status: 'ALREADY_MARKED',
        code: 'ALREADY_MARKED',
        student_id: student.id,
        student_name: student.full_name,
        first_name: firstName,
        rfid_uid: uid,
        bus_number: activeBus.bus_number,
        bus_name: activeBus.bus_name,
        route_name: existing.route_name,
        attendance_date: normalizeDateStr(existing.attendance_date),
        scan_time: existing.scan_time,
        lcd_line1: 'Already Marked',
        lcd_line2: student.full_name.slice(0, 16)
      }
    };
  }

  const insertRes = await query(
    `INSERT INTO attendance_records (student_id, bus_id, route_name, attendance_date, scan_time, scanned_at, status, source, device_id)
     VALUES ($1, $2, $3, $4, $5, $6, 'PRESENT', $7, $8)
     ON CONFLICT (student_id, attendance_date) DO NOTHING
     RETURNING id`,
    [
      student.id,
      activeBus.id,
      activeBus.route_name,
      dtInfo.date,
      dtInfo.time,
      dtInfo.iso,
      source,
      device_id || activeBus.device_id || ''
    ]
  );

  if (insertRes.rows.length === 0) {
    return {
      httpStatus: 200,
      payload: {
        status: 'ALREADY_MARKED',
        code: 'ALREADY_MARKED',
        student_id: student.id,
        student_name: student.full_name,
        first_name: firstName,
        rfid_uid: uid,
        bus_number: activeBus.bus_number,
        bus_name: activeBus.bus_name,
        route_name: activeBus.route_name,
        attendance_date: dtInfo.date,
        scan_time: dtInfo.time,
        lcd_line1: 'Already Marked',
        lcd_line2: student.full_name.slice(0, 16)
      }
    };
  }

  return {
    httpStatus: 201,
    payload: {
      status: 'MARKED',
      code: 'ATTENDANCE_MARKED',
      attendance_id: insertRes.rows[0].id,
      student_id: student.id,
      student_name: student.full_name,
      first_name: firstName,
      rfid_uid: uid,
      bus_number: activeBus.bus_number,
      bus_name: activeBus.bus_name,
      route_name: activeBus.route_name,
      attendance_date: dtInfo.date,
      scan_time: dtInfo.time,
      source,
      lcd_line1: `Welcome ${firstName}`.slice(0, 16),
      lcd_line2: 'Attendance Marked'
    }
  };
}

// Live RFID scan endpoint called by ESP8266 or Admin Simulator
router.post('/scan', requireDeviceOrAdmin, async (req, res, next) => {
  try {
    const { rfid_uid, bus_number, device_id, scanned_at } = req.body || {};
    const outcome = await processSingleScan({
      rfid_uid,
      bus_number,
      device_id,
      scanned_at,
      source: req.isDevice ? 'LIVE_RFID' : 'SIMULATOR'
    });
    return res.status(outcome.httpStatus).json(outcome.payload);
  } catch (err) {
    return next(err);
  }
});

// Offline queue synchronization endpoint called by ESP8266 when Wi-Fi reconnects
router.post('/sync', requireDeviceOrAdmin, async (req, res, next) => {
  try {
    const { device_id, bus_number, records } = req.body || {};
    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'records array is required' });
    }

    const summary = {
      total: records.length,
      synced: 0,
      duplicates: 0,
      invalid: 0,
      errors: 0,
      results: []
    };

    for (const item of records) {
      try {
        const outcome = await processSingleScan({
          rfid_uid: item.rfid_uid,
          bus_number: item.bus_number || bus_number,
          device_id: item.device_id || device_id,
          scanned_at: item.scanned_at || new Date().toISOString(),
          source: 'OFFLINE_SYNC'
        });

        if (outcome.payload.status === 'MARKED') summary.synced += 1;
        else if (outcome.payload.status === 'ALREADY_MARKED') summary.duplicates += 1;
        else if (outcome.payload.status === 'INVALID_CARD') summary.invalid += 1;
        else summary.errors += 1;

        summary.results.push({
          rfid_uid: normalizeRfidUid(item.rfid_uid),
          status: outcome.payload.status,
          student_name: outcome.payload.student_name || null,
          attendance_date: outcome.payload.attendance_date || null
        });
      } catch (itemErr) {
        summary.errors += 1;
        summary.results.push({
          rfid_uid: normalizeRfidUid(item.rfid_uid),
          status: 'ERROR',
          error: itemErr.message
        });
      }
    }

    return res.status(200).json(summary);
  } catch (err) {
    return next(err);
  }
});

export default router;
