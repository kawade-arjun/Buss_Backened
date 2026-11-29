import React, { useCallback, useEffect, useState } from 'react';
import {
  Bus,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Users,
  Volume2,
  XCircle
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import Navbar from '../components/Navbar.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import StudentProfileModal from '../components/StudentProfileModal.jsx';
import AddBusModal from '../components/AddBusModal.jsx';
import AddStudentModal from '../components/AddStudentModal.jsx';

export default function OrgDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  // Attendance tab state
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attBusId, setAttBusId] = useState('');
  const [attRoute, setAttRoute] = useState('');
  const [attendanceData, setAttendanceData] = useState(null);
  const [attSubTab, setAttSubTab] = useState('present');

  // Students directory state
  const [searchQuery, setSearchQuery] = useState('');
  const [studentBusFilter, setStudentBusFilter] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  // Modals
  const [showAddBus, setShowAddBus] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);

  // Simulator state
  const [simUid, setSimUid] = useState('A3B4C5D6');
  const [simDeviceId, setSimDeviceId] = useState('ESP8266-BUS-01');
  const [simResult, setSimResult] = useState(null);
  const [simRunning, setSimRunning] = useState(false);

  const loadOverview = useCallback(async () => {
    const res = await apiRequest('/api/org/overview');
    setOverview(res);
    if (res.stats?.today_date && !attDate) {
      setAttDate(res.stats.today_date);
    }
  }, []);

  const loadAttendance = useCallback(async () => {
    const params = new URLSearchParams({ date: attDate });
    if (attBusId) params.set('bus_id', attBusId);
    if (attRoute) params.set('route', attRoute);
    const res = await apiRequest(`/api/org/attendance?${params.toString()}`);
    setAttendanceData(res);
  }, [attDate, attBusId, attRoute]);

  const loadStudents = useCallback(async () => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (studentBusFilter) params.set('bus_id', studentBusFilter);
    const res = await apiRequest(`/api/org/students?${params.toString()}`);
    setStudents(res.students || []);
  }, [searchQuery, studentBusFilter]);

  useEffect(() => {
    Promise.all([loadOverview(), loadAttendance(), loadStudents()])
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudents();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadStudents]);

  async function refreshAll() {
    await Promise.all([loadOverview(), loadAttendance(), loadStudents()]);
  }

  async function handleSimulateScan(e) {
    e.preventDefault();
    setSimRunning(true);
    try {
      const res = await apiRequest('/api/attendance/scan', {
        method: 'POST',
        body: JSON.stringify({ rfid_uid: simUid, device_id: simDeviceId })
      });
      setSimResult({
        ...res,
        buzzer: res.status === 'MARKED' ? '1 Short Beep (150ms)' : '2 Short Beeps (Duplicate)'
      });
      await refreshAll();
    } catch (err) {
      if (err.data?.status === 'INVALID_CARD') {
        setSimResult({
          ...err.data,
          buzzer: '3 Short Beeps (Invalid Card)'
        });
      } else {
        setSimResult({
          status: 'NETWORK_ERROR',
          lcd_line1: 'Network Error',
          lcd_line2: 'Saved Offline',
          buzzer: 'Long Low Tone'
        });
      }
    } finally {
      setSimRunning(false);
    }
  }

  function exportAttendanceCsv() {
    if (!attendanceData) return;
    const rows = [
      ['Student Code', 'Student Name', 'RFID UID', 'Bus Number', 'Route', 'Date', 'Status', 'Scan Time'],
      ...attendanceData.present_students.map((s) => [
        s.student_code, s.full_name, s.rfid_uid, s.bus_number, s.route_name, attendanceData.date, 'PRESENT', s.scan_time
      ]),
      ...attendanceData.absent_students.map((s) => [
        s.student_code, s.full_name, s.rfid_uid, s.bus_number, s.route_name, attendanceData.date, 'ABSENT', ''
      ])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bus-attendance-${attendanceData.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !overview) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="p-8 text-center text-sm text-slate-500">Loading organization dashboard...</div>
      </div>
    );
  }

  const stats = overview?.stats || {};
  const buses = overview?.buses || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Top Action Bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Transport & Attendance Overview</h2>
            <p className="text-sm text-slate-500">Real-time RFID bus boarding telemetry and student roster</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 sm:text-sm"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddBus(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Bus</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddStudent(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Register Student</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Total Buses" value={stats.total_buses ?? 0} subtext="Active RFID units" icon={Bus} tone="indigo" />
          <StatCard label="Registered Students" value={stats.total_students ?? 0} subtext="Assigned RFID passes" icon={Users} tone="slate" />
          <StatCard label="Present Today" value={stats.today_present ?? 0} subtext={`${stats.today_attendance_rate ?? 0}% boarded`} icon={CheckCircle2} tone="emerald" />
          <StatCard label="Absent Today" value={stats.today_absent ?? 0} subtext={`Date: ${stats.today_date || ''}`} icon={XCircle} tone="rose" />
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex gap-2 overflow-x-auto border-b border-slate-200 pb-px">
          {[
            { id: 'overview', label: 'Buses & Live Scans' },
            { id: 'attendance', label: 'Date & Route Attendance' },
            { id: 'students', label: 'Student Directory' },
            { id: 'simulator', label: 'ESP8266 Scan Simulator' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Overview & Buses */}
        {activeTab === 'overview' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Bus Fleet & Assigned Routes</h3>
                <span className="text-xs font-medium text-slate-500">{buses.length} buses configured</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {buses.map((bus) => (
                  <div key={bus.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900">{bus.bus_name}</h4>
                        <p className="font-mono text-xs font-semibold text-brand-700">{bus.bus_number}</p>
                      </div>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                        {bus.student_count} Students
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-medium text-slate-800">{bus.route_name}</p>
                    <p className="mt-1 text-xs text-slate-500">{bus.route_stops}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <span>Today: <strong className="text-emerald-700">{bus.today_present_count}/{bus.student_count}</strong></span>
                      <span className="font-mono text-[11px] text-slate-400">{bus.device_id || 'No Device'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Recent RFID Scans</h3>
                <Radio className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-4 space-y-3">
                {(overview?.recent_scans || []).map((scan) => (
                  <div
                    key={scan.id}
                    onClick={() => setSelectedStudentId(scan.student_id)}
                    className="cursor-pointer rounded-xl border border-slate-100 bg-slate-50 p-3 transition hover:border-brand-200 hover:bg-indigo-50/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{scan.student_name}</p>
                      <StatusBadge status={scan.source} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{scan.bus_number}</span>
                      <span className="font-mono">{scan.attendance_date} {scan.scan_time}</span>
                    </div>
                  </div>
                ))}
                {(overview?.recent_scans || []).length === 0 && (
                  <p className="py-8 text-center text-xs text-slate-400">No scans recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Date & Route Attendance */}
        {activeTab === 'attendance' && (
          <div className="mt-6 space-y-5">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
              <div className="grid flex-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <Calendar className="h-3.5 w-3.5" /> Date
                  </label>
                  <input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Filter by Bus</label>
                  <select
                    value={attBusId}
                    onChange={(e) => setAttBusId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">All Buses</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.id}>{b.bus_name} ({b.bus_number})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Filter by Route</label>
                  <select
                    value={attRoute}
                    onChange={(e) => setAttRoute(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">All Routes</option>
                    {(attendanceData?.routes || []).map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={exportAttendanceCsv}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                <span>Export CSV</span>
              </button>
            </div>

            {attendanceData && (
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAttSubTab('present')}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold sm:text-sm ${
                        attSubTab === 'present' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Present ({attendanceData.summary.present_count})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttSubTab('absent')}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold sm:text-sm ${
                        attSubTab === 'absent' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Absent ({attendanceData.summary.absent_count})
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-slate-500">
                    Rate: {attendanceData.summary.attendance_rate}% ({attendanceData.summary.present_count}/{attendanceData.summary.total_students})
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3 text-left">Student</th>
                        <th className="px-4 py-3 text-left">RFID UID</th>
                        <th className="px-4 py-3 text-left">Bus & Route</th>
                        <th className="px-4 py-3 text-left">{attSubTab === 'present' ? 'Scan Time' : 'Parent Phone'}</th>
                        <th className="px-4 py-3 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(attSubTab === 'present' ? attendanceData.present_students : attendanceData.absent_students).map((st) => (
                        <tr
                          key={st.id}
                          onClick={() => setSelectedStudentId(st.id)}
                          className="cursor-pointer hover:bg-slate-50"
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{st.full_name}</p>
                            <p className="text-xs text-slate-500">{st.student_code} • {st.grade}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">{st.rfid_uid}</td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-semibold text-slate-800">{st.bus_number}</p>
                            <p className="text-xs text-slate-500">{st.route_name}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {attSubTab === 'present' ? st.scan_time : st.parent_phone}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={st.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Searchable Student Directory */}
        {activeTab === 'students' && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by student name, code, RFID UID, bus number, route, or parent..."
                  className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-600"
                />
              </div>
              <select
                value={studentBusFilter}
                onChange={(e) => setStudentBusFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Buses</option>
                {buses.map((b) => (
                  <option key={b.id} value={b.id}>{b.bus_name}</option>
                ))}
              </select>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Student</th>
                      <th className="px-4 py-3 text-left">RFID UID</th>
                      <th className="px-4 py-3 text-left">Bus & Route</th>
                      <th className="px-4 py-3 text-left">Parent</th>
                      <th className="px-4 py-3 text-left">Month %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((st) => (
                      <tr
                        key={st.id}
                        onClick={() => setSelectedStudentId(st.id)}
                        className="cursor-pointer transition hover:bg-indigo-50/40"
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-brand-700 hover:underline">{st.full_name}</p>
                          <p className="text-xs text-slate-500">{st.student_code} • {st.grade}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">{st.rfid_uid}</td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-semibold text-slate-800">{st.bus_name} ({st.bus_number})</p>
                          <p className="text-xs text-slate-500">{st.route_name}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-medium text-slate-800">{st.parent_name}</p>
                          <p className="text-xs text-slate-500">{st.parent_phone}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                            {st.month_attendance_percentage}%
                          </span>
                        </td>
                      </tr>
                    ))}
                    {students.length === 0 && (
                      <tr>
                        <td colSpan="5" className="px-4 py-8 text-center text-sm text-slate-400">
                          No matching students found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Hardware Scan Simulator */}
        {activeTab === 'simulator' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-brand-600" />
                <h3 className="text-base font-bold text-slate-900">ESP8266 + MFRC522 Live Simulator</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Calls the real <code className="rounded bg-slate-100 px-1 py-0.5">/api/attendance/scan</code> endpoint and updates the database immediately.
              </p>

              <form onSubmit={handleSimulateScan} className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Bus Reader Device</label>
                  <select
                    value={simDeviceId}
                    onChange={(e) => setSimDeviceId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {buses.map((b) => (
                      <option key={b.id} value={b.device_id || ''}>
                        {b.device_id} — {b.bus_name} ({b.bus_number})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">RFID Card UID (Hex)</label>
                  <input
                    required
                    value={simUid}
                    onChange={(e) => setSimUid(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                    placeholder="e.g. A3B4C5D6 or DEADBEEF"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {students.slice(0, 4).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSimUid(s.rfid_uid)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50"
                    >
                      {s.full_name.split(' ')[0]} ({s.rfid_uid})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSimUid('DEADBEEF')}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                  >
                    Unregistered (DEADBEEF)
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={simRunning}
                  className="w-full rounded-xl bg-brand-600 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {simRunning ? 'Scanning...' : 'Simulate RFID Card Tap'}
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-slate-900">128x64 I2C OLED & Buzzer Output</h3>
              <div className="mt-4 rounded-2xl border-4 border-slate-800 bg-slate-950 p-4 shadow-inner">
                <div className="rounded-lg border border-sky-900/60 bg-black px-4 py-4 font-mono text-sky-300">
                  <div className="flex items-center justify-between border-b border-sky-900/60 pb-1.5 text-[11px] text-amber-300">
                    <span>SMARTBUS</span>
                    <span>ONLINE</span>
                  </div>
                  <div className="mt-2 truncate text-lg font-bold">{simResult?.lcd_line1 || 'Tap Card'}</div>
                  <div className="mt-1 truncate text-sm text-sky-200">{simResult?.lcd_line2 || 'Ready to scan RFID...'}</div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-700">
                <Volume2 className="h-4 w-4 text-brand-600" />
                <span>
                  <strong>Buzzer:</strong> {simResult?.buzzer || 'Idle'}
                </span>
              </div>

              {simResult && (
                <pre className="mt-4 max-h-48 overflow-auto rounded-xl bg-slate-900 p-3 text-xs text-emerald-300">
                  {JSON.stringify(simResult, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </main>

      <StudentProfileModal
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />
      <AddBusModal
        isOpen={showAddBus}
        onClose={() => setShowAddBus(false)}
        onCreated={refreshAll}
      />
      <AddStudentModal
        isOpen={showAddStudent}
        onClose={() => setShowAddStudent(false)}
        buses={buses}
        onCreated={refreshAll}
      />
    </div>
  );
}
