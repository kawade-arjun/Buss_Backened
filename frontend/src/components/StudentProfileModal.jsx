import React, { useEffect, useState } from 'react';
import { Bus, CreditCard, Mail, MapPin, Phone, User, X } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import StatusBadge from './StatusBadge.jsx';

export default function StudentProfileModal({ studentId, onClose }) {
  const [data, setData] = useState(null);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    setError('');
    apiRequest(`/api/org/students/${studentId}?month=${month}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [studentId, month]);

  if (!studentId) return null;

  const recentMonths = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date();
    dt.setDate(1);
    dt.setMonth(dt.getMonth() - i);
    const val = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    return { val, label };
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Student Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading student profile...</div>
          ) : error ? (
            <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
          ) : data ? (
            <div className="space-y-6">
              {/* Header Identity */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold text-slate-900">{data.student.full_name}</h3>
                    <span className="rounded-md bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
                      {data.student.student_code}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{data.student.grade}</p>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2">
                  <CreditCard className="h-4 w-4 text-brand-600" />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">RFID UID</p>
                    <p className="font-mono text-sm font-bold text-slate-800">{data.student.rfid_uid}</p>
                  </div>
                </div>
              </div>

              {/* Bus & Parent Grid */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Bus className="h-4 w-4 text-brand-600" />
                    <span>Assigned Bus & Route</span>
                  </div>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Bus Name</dt>
                      <dd className="font-medium text-slate-900">{data.student.bus.bus_name}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Reg. Number</dt>
                      <dd className="font-mono font-semibold text-slate-900">{data.student.bus.bus_number}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Route</dt>
                      <dd className="text-right font-medium text-slate-900">{data.student.bus.route_name}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Boarding Stop</dt>
                      <dd className="font-medium text-slate-900">{data.student.boarding_stop || '—'}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <User className="h-4 w-4 text-emerald-600" />
                    <span>Parent Details</span>
                  </div>
                  <div className="mt-3 space-y-2 text-sm text-slate-700">
                    <p className="font-semibold text-slate-900">{data.student.parent.full_name}</p>
                    <p className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{data.student.parent.phone}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span className="break-all">{data.student.parent.email}</span>
                    </p>
                    {data.student.parent.address && (
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{data.student.parent.address}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Monthly Attendance Summary */}
              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-sm font-bold text-slate-900">Monthly Attendance Summary</h4>
                  <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700"
                  >
                    {recentMonths.map((m) => (
                      <option key={m.val} value={m.val}>{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xs text-slate-500">Working Days</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">{data.monthly_summary.total_working_days}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3 text-center">
                    <p className="text-xs text-emerald-700">Present Days</p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">{data.monthly_summary.present_days}</p>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-3 text-center">
                    <p className="text-xs text-rose-700">Absent Days</p>
                    <p className="mt-1 text-xl font-bold text-rose-700">{data.monthly_summary.absent_days}</p>
                  </div>
                  <div className="rounded-xl bg-indigo-50 p-3 text-center">
                    <p className="text-xs text-indigo-700">Attendance %</p>
                    <p className="mt-1 text-xl font-bold text-indigo-700">{data.monthly_summary.attendance_percentage}%</p>
                  </div>
                </div>

                <div className="mt-4 max-h-56 overflow-y-auto rounded-xl border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Status</th>
                        <th className="px-3 py-2 text-left">Scan Time</th>
                        <th className="px-3 py-2 text-left">Bus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {data.monthly_summary.daily_records.map((rec) => (
                        <tr key={rec.date}>
                          <td className="px-3 py-2 font-mono text-xs text-slate-700">{rec.date}</td>
                          <td className="px-3 py-2"><StatusBadge status={rec.status} /></td>
                          <td className="px-3 py-2 font-mono text-xs text-slate-600">{rec.scan_time || '—'}</td>
                          <td className="px-3 py-2 text-xs text-slate-600">{rec.bus_number || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
