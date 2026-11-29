import React, { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client.js';

export default function AddBusModal({ isOpen, onClose, onCreated }) {
  const [form, setForm] = useState({
    bus_name: '',
    bus_number: '',
    route_name: '',
    route_stops: '',
    driver_name: '',
    driver_phone: '',
    capacity: 40,
    device_id: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiRequest('/api/org/buses', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      setForm({
        bus_name: '',
        bus_number: '',
        route_name: '',
        route_stops: '',
        driver_name: '',
        driver_phone: '',
        capacity: 40,
        device_id: ''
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
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">Register New Bus & Route</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-5">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Bus Name *</label>
              <input
                required
                placeholder="e.g. Metro Express 04"
                value={form.bus_name}
                onChange={(e) => setForm({ ...form, bus_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Registration Number *</label>
              <input
                required
                placeholder="e.g. MH-12-SB-8899"
                value={form.bus_number}
                onChange={(e) => setForm({ ...form, bus_number: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Assigned Route *</label>
            <input
              required
              placeholder="e.g. Route D - Wakad to Campus"
              value={form.route_name}
              onChange={(e) => setForm({ ...form, route_name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Route Stops</label>
            <input
              placeholder="Wakad -> Hinjewadi -> Balewadi -> Campus"
              value={form.route_stops}
              onChange={(e) => setForm({ ...form, route_stops: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Driver Name</label>
              <input
                value={form.driver_name}
                onChange={(e) => setForm({ ...form, driver_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Driver Phone</label>
              <input
                value={form.driver_phone}
                onChange={(e) => setForm({ ...form, driver_phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Capacity</label>
              <input
                type="number"
                min="1"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">ESP8266 Device ID</label>
              <input
                placeholder="ESP8266-BUS-04"
                value={form.device_id}
                onChange={(e) => setForm({ ...form, device_id: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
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
              {submitting ? 'Saving...' : 'Save Bus'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
