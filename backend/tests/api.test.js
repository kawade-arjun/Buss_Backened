import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDb, closeDb } from '../src/db/index.js';
import { seedDatabase } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

let server;
let baseUrl;
let tempDbPath;
let adminToken;
let priyaToken;
let rajeshToken;

test.before(async () => {
  tempDbPath = path.join(os.tmpdir(), `smart-bus-test-${Date.now()}.db`);
  await initDb(tempDbPath);
  await seedDatabase({ forceReset: true });

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closeDb();
  if (tempDbPath && fs.existsSync(tempDbPath)) {
    fs.unlinkSync(tempDbPath);
  }
});

async function api(pathname, options = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('health endpoint returns ok', async () => {
  const res = await api('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.dialect, 'sqlite');
});

test('auth enforces portal role separation and issues JWTs', async () => {
  const wrongPortal = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'priya.sharma@parent.edu', password: 'Parent@123', portal: 'admin' })
  });
  assert.equal(wrongPortal.status, 403);

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@smartbus.edu', password: 'Admin@123', portal: 'admin' })
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.user.role, 'admin');
  adminToken = adminLogin.body.token;

  const priyaLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'priya.sharma@parent.edu', password: 'Parent@123', portal: 'parent' })
  });
  assert.equal(priyaLogin.status, 200);
  priyaToken = priyaLogin.body.token;

  const rajeshLogin = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'rajesh.patel@parent.edu', password: 'Parent@123', portal: 'parent' })
  });
  assert.equal(rajeshLogin.status, 200);
  rajeshToken = rajeshLogin.body.token;
});

test('ESP8266 scan handles valid, duplicate, and invalid RFID cards', async () => {
  // Missing device key
  const unauth = await api('/api/attendance/scan', {
    method: 'POST',
    body: JSON.stringify({ rfid_uid: 'A3B4C5D6' })
  });
  assert.equal(unauth.status, 401);

  // Valid scan (Aarav Sharma, seeded unmarked on today)
  const valid = await api('/api/attendance/scan', {
    method: 'POST',
    headers: { 'X-Device-Key': env.deviceApiKey },
    body: JSON.stringify({ rfid_uid: 'a3:b4:c5:d6', device_id: 'ESP8266-BUS-01' })
  });
  assert.equal(valid.status, 201);
  assert.equal(valid.body.status, 'MARKED');
  assert.equal(valid.body.lcd_line1, 'Welcome Aarav');
  assert.equal(valid.body.lcd_line2, 'Attendance Marked');

  // Duplicate scan same day
  const dup = await api('/api/attendance/scan', {
    method: 'POST',
    headers: { 'X-Device-Key': env.deviceApiKey },
    body: JSON.stringify({ rfid_uid: 'A3B4C5D6', device_id: 'ESP8266-BUS-01' })
  });
  assert.equal(dup.status, 200);
  assert.equal(dup.body.status, 'ALREADY_MARKED');
  assert.equal(dup.body.lcd_line1, 'Already Marked');

  // Unregistered card
  const invalid = await api('/api/attendance/scan', {
    method: 'POST',
    headers: { 'X-Device-Key': env.deviceApiKey },
    body: JSON.stringify({ rfid_uid: 'DEADBEEF', device_id: 'ESP8266-BUS-01' })
  });
  assert.equal(invalid.status, 404);
  assert.equal(invalid.body.status, 'INVALID_CARD');
  assert.equal(invalid.body.lcd_line1, 'Invalid Card');
  assert.equal(invalid.body.lcd_line2, 'Access Denied');
});

test('ESP8266 offline queue sync processes new, duplicate, and invalid records safely', async () => {
  const syncRes = await api('/api/attendance/sync', {
    method: 'POST',
    headers: { 'X-Device-Key': env.deviceApiKey },
    body: JSON.stringify({
      device_id: 'ESP8266-BUS-01',
      records: [
        { rfid_uid: '9F8E7D6C', scanned_at: new Date().toISOString() }, // Kabir (unmarked today -> MARKED)
        { rfid_uid: 'A3B4C5D6', scanned_at: new Date().toISOString() }, // Aarav (already marked -> ALREADY_MARKED)
        { rfid_uid: 'CAFEBABE', scanned_at: new Date().toISOString() }  // Invalid -> INVALID_CARD
      ]
    })
  });
  assert.equal(syncRes.status, 200);
  assert.equal(syncRes.body.synced, 1);
  assert.equal(syncRes.body.duplicates, 1);
  assert.equal(syncRes.body.invalid, 1);
});

test('Organization dashboard API returns stats, route attendance, search, and student profile', async () => {
  const overview = await api('/api/org/overview', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(overview.status, 200);
  assert.equal(overview.body.stats.total_buses, 3);
  assert.equal(overview.body.stats.total_students, 8);
  assert.equal(overview.body.buses.length, 3);

  const search = await api('/api/org/students?search=Aarav', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(search.status, 200);
  assert.equal(search.body.students.length, 1);
  const aaravId = search.body.students[0].id;

  const profile = await api(`/api/org/students/${aaravId}`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(profile.status, 200);
  assert.equal(profile.body.student.rfid_uid, 'A3B4C5D6');
  assert.equal(profile.body.student.parent.email, 'priya.sharma@parent.edu');
  assert.ok(profile.body.monthly_summary.attendance_percentage >= 0);

  const att = await api('/api/org/attendance', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(att.status, 200);
  assert.equal(att.body.summary.present_count + att.body.summary.absent_count, 8);
});

test('Parent dashboard enforces strict RBAC and child ownership isolation', async () => {
  // Parent blocked from org endpoints
  const orgAttempt = await api('/api/org/overview', {
    headers: { Authorization: `Bearer ${priyaToken}` }
  });
  assert.equal(orgAttempt.status, 403);

  const priyaChildren = await api('/api/parent/children', {
    headers: { Authorization: `Bearer ${priyaToken}` }
  });
  assert.equal(priyaChildren.status, 200);
  assert.equal(priyaChildren.body.children.length, 2); // Aarav & Diya

  const rajeshChildren = await api('/api/parent/children', {
    headers: { Authorization: `Bearer ${rajeshToken}` }
  });
  assert.equal(rajeshChildren.status, 200);
  assert.equal(rajeshChildren.body.children.length, 1); // Vivaan

  const vivaanId = rajeshChildren.body.children[0].id;

  // Priya trying to access Rajesh's child MUST get 403 Forbidden
  const crossParentAttempt = await api(`/api/parent/students/${vivaanId}/attendance`, {
    headers: { Authorization: `Bearer ${priyaToken}` }
  });
  assert.equal(crossParentAttempt.status, 403);

  // Rajesh viewing Vivaan's attendance for previous month
  const prevMonth = rajeshChildren.body.available_months[1].value;
  const vivaanAtt = await api(`/api/parent/students/${vivaanId}/attendance?month=${prevMonth}`, {
    headers: { Authorization: `Bearer ${rajeshToken}` }
  });
  assert.equal(vivaanAtt.status, 200);
  assert.equal(vivaanAtt.body.summary.month, prevMonth);
  assert.ok(vivaanAtt.body.summary.total_working_days > 0);
  assert.equal(
    vivaanAtt.body.summary.present_days + vivaanAtt.body.summary.absent_days,
    vivaanAtt.body.summary.total_working_days
  );
});
