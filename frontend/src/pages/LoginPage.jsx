import React, { useState } from 'react';
import { Bus, Lock, Mail, Radio, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const [portal, setPortal] = useState('admin');
  const [email, setEmail] = useState('admin@smartbus.edu');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function switchPortal(nextPortal) {
    setPortal(nextPortal);
    setError('');
    if (nextPortal === 'admin') {
      setEmail('admin@smartbus.edu');
      setPassword('Admin@123');
    } else {
      setEmail('priya.sharma@parent.edu');
      setPassword('Parent@123');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password, portal });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/30">
            <Bus className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            SmartBus Pass System
          </h1>
          <p className="mt-1.5 text-sm text-indigo-200">
            IoT RFID Bus Pass & Real-Time Student Attendance Portal
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          {/* Role Portal Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
            <button
              type="button"
              onClick={() => switchPortal('admin')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
                portal === 'admin'
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Organization</span>
            </button>
            <button
              type="button"
              onClick={() => switchPortal('parent')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
                portal === 'parent'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Parent Portal</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20"
                  placeholder={portal === 'admin' ? 'admin@smartbus.edu' : 'parent@example.com'}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full rounded-xl py-3 text-sm font-semibold text-white shadow-sm transition disabled:opacity-50 ${
                portal === 'admin'
                  ? 'bg-brand-600 hover:bg-brand-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {submitting
                ? 'Signing in...'
                : portal === 'admin'
                  ? 'Sign In to Organization Dashboard'
                  : 'Sign In to Parent Dashboard'}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Radio className="h-3.5 w-3.5 text-brand-600" />
              <span>Demo Credentials</span>
            </div>
            <div className="mt-2 space-y-1">
              <p>
                <span className="font-semibold">Admin:</span> admin@smartbus.edu / Admin@123
              </p>
              <p>
                <span className="font-semibold">Parent:</span> priya.sharma@parent.edu / Parent@123
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
