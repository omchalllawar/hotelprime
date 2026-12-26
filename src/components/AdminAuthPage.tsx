import React, { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { api, setAuthToken } from '../lib/api.ts';
import type { PublicUser } from '../shared/types.ts';
import { btnPrimary, inputClass, labelClass } from './Ui.tsx';

const STAFF_QUICK_ACCOUNTS = [
  { label: 'Super Admin', role: 'Full System', email: 'superadmin@hotelprime.com' },
  { label: 'Hotel Admin', role: 'Operations', email: 'admin@hotelprime.com' },
  { label: 'Receptionist', role: 'Front Desk', email: 'reception@hotelprime.com' },
  { label: 'Accountant', role: 'Billing & GST', email: 'accounts@hotelprime.com' },
  { label: 'Housekeeping', role: 'Rooms & Care', email: 'housekeeping@hotelprime.com' },
  { label: 'Restaurant', role: 'Dining & POS', email: 'restaurant@hotelprime.com' },
];

export function AdminAuthPage({
  onSuccess,
  onNavigate,
}: {
  onSuccess: (user: PublicUser) => void;
  onNavigate: (path: string) => void;
}) {
  const [email, setEmail] = useState('admin@hotelprime.com');
  const [password, setPassword] = useState('HotelPrime@2026');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post<{ user: PublicUser; token?: string }>('/api/auth/login', {
        email,
        password,
        portal: 'staff',
      });
      if (res.token) setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in to staff portal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100 flex flex-col">
      <header className="h-16 border-b border-slate-800/80 px-6 flex items-center justify-between bg-[#070B14]/90 backdrop-blur-md">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to HotelPrime Website
        </button>
        <span className="font-display text-base font-bold tracking-tight text-white">
          HotelPrime <span className="text-violet-400 font-medium text-xs ml-1.5">Operations Console</span>
        </span>
        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          Guest Login
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[440px]">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-7 sm:p-8 shadow-2xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-violet-600/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-violet-400" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-white tracking-tight">
                  Staff & Admin Sign In
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Authorized hotel personnel only · Role-isolated workspace
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className={labelClass}>
                  Staff Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hotelprime.com"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className={labelClass}>
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={4}
                  autoComplete="current-password"
                  className={inputClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter staff password"
                />
              </div>

              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button type="submit" disabled={submitting} className={`${btnPrimary} w-full py-2.5`}>
                <Lock className="w-3.5 h-3.5" />
                {submitting ? 'Verifying Credentials…' : 'Enter Staff Portal'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-800/80">
              <p className="text-xs font-medium text-slate-400 mb-3">
                Quick staff access (password: <span className="font-mono text-slate-300">HotelPrime@2026</span>)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {STAFF_QUICK_ACCOUNTS.map((acct) => {
                  const selected = email.toLowerCase() === acct.email;
                  return (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => {
                        setEmail(acct.email);
                        setPassword('HotelPrime@2026');
                        setError('');
                      }}
                      className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-violet-500/60 bg-violet-600/15 text-white'
                          : 'border-slate-800 bg-[#070B14]/60 text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      <span className="block text-xs font-medium truncate">{acct.label}</span>
                      <span className="block text-[11px] text-slate-500 truncate">{acct.role}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 mt-5">
            Booking a stay as a guest?{' '}
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="text-violet-400 hover:text-violet-300 underline underline-offset-4 cursor-pointer"
            >
              Go to Guest Login
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
