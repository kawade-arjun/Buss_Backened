import React, { useEffect, useState } from 'react';
import { Bus, CalendarDays, CheckCircle2, CreditCard, MapPin, Percent, Phone, UserCheck, XCircle } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import Navbar from '../components/Navbar.jsx';
import StatCard from '../components/StatCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function ParentDashboard() {
  const [children, setChildren] = useState([]);
  const [availableMonths, setAvailableMonths] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/parent/children')
      .then((res) => {
        const kids = res.children || [];
        const months = res.available_months || [];
        setChildren(kids);
        setAvailableMonths(months);
        if (kids.length > 0) setSelectedChildId(kids[0].id);
        if (months.length > 0) setSelectedMonth(months[0].value);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedChildId || !selectedMonth) return;
    setError('');
    apiRequest(`/api/parent/students/${selectedChildId}/attendance?month=${selectedMonth}`)
      .then((res) => setAttendance(res))
      .catch((err) => setError(err.message));
  }, [selectedChildId, selectedMonth]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="p-8 text-center text-sm text-slate-500">Loading parent portal...</div>
      </div>
    );
  }

  const student = attendance?.student;
  const summary = attendance?.summary;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
        )}

        {/* Child Switcher (when parent has multiple children) */}
        {children.length > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Select Child:</span>
            {children.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => setSelectedChildId(child.id)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  selectedChildId === child.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {child.full_name}
              </button>
            ))}
          </div>
        )}

        {children.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No student records linked to your account yet. Please contact the transport administrator.
          </div>
        ) : student && summary ? (
          <div className="space-y-6">
            {/* Student & Bus Info Header */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <UserCheck className="h-3.5 w-3.5" /> Active Bus Pass
                    </span>
                    <h2 className="mt-2 text-2xl font-bold text-slate-900">{student.full_name}</h2>
                    <p className="text-sm text-slate-500">{student.student_code} • {student.grade}</p>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
                    <CreditCard className="h-4 w-4 text-brand-600" />
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">RFID Card UID</p>
                      <p className="font-mono text-sm font-bold text-slate-800">{student.rfid_uid}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <Bus className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                    <div className="text-sm">
                      <p className="font-semibold text-slate-900">
                        {student.bus_name} ({student.bus_number})
                      </p>
                      <p className="text-xs text-slate-500">{student.route_name}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div className="text-sm">
                      <p className="font-semibold text-slate-900">Stop: {student.boarding_stop || 'Main Stop'}</p>
                      <p className="text-xs text-slate-500">{student.route_stops}</p>
                    </div>
                  </div>
                </div>

                {student.driver_name && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <Phone className="h-3.5 w-3.5" />
                    <span>Driver: {student.driver_name} ({student.driver_phone})</span>
                  </div>
                )}
              </div>

              {/* Month Selector & Progress */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <CalendarDays className="h-4 w-4 text-brand-600" /> Select Month
                  </label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800"
                  >
                    {availableMonths.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="mt-5">
                  <div className="flex items-end justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">Monthly Attendance</span>
                    <span className="text-2xl font-bold text-emerald-700">{summary.attendance_percentage}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${Math.min(100, summary.attendance_percentage)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {summary.present_days} of {summary.total_working_days} school bus days attended
                  </p>
                </div>
              </div>
            </div>

            {/* Monthly Summary KPIs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <StatCard label="Present Days" value={summary.present_days} icon={CheckCircle2} tone="emerald" />
              <StatCard label="Absent Days" value={summary.absent_days} icon={XCircle} tone="rose" />
              <StatCard label="School Days" value={summary.total_working_days} icon={CalendarDays} tone="slate" />
              <StatCard label="Attendance %" value={`${summary.attendance_percentage}%`} icon={Percent} tone="indigo" />
            </div>

            {/* Date-wise Attendance Log */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4">
                <h3 className="text-base font-bold text-slate-900">Date-wise Bus Attendance ({summary.month})</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3 text-left">Boarding Time</th>
                      <th className="px-4 py-3 text-left">Bus & Route</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.daily_records.map((rec) => (
                      <tr key={rec.date} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-slate-800">{rec.date}</td>
                        <td className="px-4 py-3"><StatusBadge status={rec.status} /></td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{rec.scan_time || '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {rec.bus_number ? `${rec.bus_number} (${rec.route_name})` : '—'}
                        </td>
                      </tr>
                    ))}
                    {summary.daily_records.length === 0 && (
                      <tr>
                        <td colSpan="4" className="px-4 py-8 text-center text-sm text-slate-400">
                          No school bus days recorded for this month yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
