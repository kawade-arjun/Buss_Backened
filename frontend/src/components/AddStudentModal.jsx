import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client.js';

export default function AddStudentModal({ isOpen, onClose, buses, onCreated }) {
  const [parents, setParents] = useState([]);
  const [parentMode, setParentMode] = useState('existing');
  const [form, setForm] = useState({
    student_code: '',
    full_name: '',
    grade: '',
    rfid_uid: '',
    bus_id: '',
    boarding_stop: '',
    parent_id: '',
    new_parent: { full_name: '', email: '', phone: '', password: '', address: '' }
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    apiRequest('/api/org/parents')
      .then((res) => {
        setParents(res.parents || []);
        if (res.parents?.length > 0 && !form.parent_id) {
          setForm((prev) => ({ ...prev, parent_id: String(res.parents[0].id) }));
        }
      })
      .catch(() => {});
    if (buses?.length > 0 && !form.bus_id) {
      setForm((prev) => ({ ...prev, bus_id: String(buses[0].id) }));
    }
  }, [isOpen, buses]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        student_code: form.student_code,
        full_name: form.full_name,
        grade: form.grade,
        rfid_uid: form.rfid_uid,
        bus_id: Number(form.bus_id),
        boarding_stop: form.boarding_stop,
        ...(parentMode === 'existing'
          ? { parent_id: Number(form.parent_id) }
          : { new_parent: form.new_parent })
      };
      await apiRequest('/api/org/students', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">Register Student & RFID Pass</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Student Full Name *</label>
              <input
                required
                placeholder="e.g. Aarav Sharma"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Student Code *</label>
              <input
                required
                placeholder="STU-2026-009"
                value={form.student_code}
                onChange={(e) => setForm({ ...form, student_code: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">RFID Card UID (Hex) *</label>
              <input
                required
                placeholder="e.g. 12AB34CD"
                value={form.rfid_uid}
                onChange={(e) => setForm({ ...form, rfid_uid: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Grade / Class</label>
              <input
                placeholder="Grade 7 - A"
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Assigned Bus *</label>
              <select
                required
                value={form.bus_id}
                onChange={(e) => setForm({ ...form, bus_id: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {buses.map((b) => (
                  <option key={b.id} value={b.id}>{b.bus_name} ({b.bus_number})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Boarding Stop</label>
              <input
                placeholder="e.g. Paud Road"
                value={form.boarding_stop}
                onChange={(e) => setForm({ ...form, boarding_stop: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Parent Account</span>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setParentMode('existing')}
                  className={`rounded-md px-2.5 py-1 font-semibold ${parentMode === 'existing' ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}
                >
                  Existing Parent
                </button>
                <button
                  type="button"
                  onClick={() => setParentMode('new')}
                  className={`rounded-md px-2.5 py-1 font-semibold ${parentMode === 'new' ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}
                >
                  New Parent
                </button>
              </div>
            </div>

            {parentMode === 'existing' ? (
              <select
                required
                value={form.parent_id}
                onChange={(e) => setForm({ ...form, parent_id: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name} ({p.email})</option>
                ))}
              </select>
            ) : (
              <div className="space-y-2.5">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Parent Full Name *"
                    value={form.new_parent.full_name}
                    onChange={(e) => setForm({ ...form, new_parent: { ...form.new_parent, full_name: e.target.value } })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Phone *"
                    value={form.new_parent.phone}
                    onChange={(e) => setForm({ ...form, new_parent: { ...form.new_parent, phone: e.target.value } })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    type="email"
                    placeholder="Email *"
                    value={form.new_parent.email}
                    onChange={(e) => setForm({ ...form, new_parent: { ...form.new_parent, email: e.target.value } })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    placeholder="Password (default: Parent@123)"
                    value={form.new_parent.password}
                    onChange={(e) => setForm({ ...form, new_parent: { ...form.new_parent, password: e.target.value } })}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <input
                  placeholder="Home Address"
                  value={form.new_parent.address}
                  onChange={(e) => setForm({ ...form, new_parent: { ...form.new_parent, address: e.target.value } })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {submitting ? 'Registering...' : 'Register Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
