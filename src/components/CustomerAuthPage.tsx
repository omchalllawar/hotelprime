import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Sparkles } from 'lucide-react';
import { api, setAuthToken } from '../lib/api.ts';
import type { PublicUser } from '../shared/types.ts';
import { ResilientImage, btnPrimary, inputClass, labelClass } from './Ui.tsx';

const GUEST_AUTH_IMAGE = '/src/assets/images/room_presidential_suite_1798304293176.jpg';

export function CustomerAuthPage({
  mode,
  onSuccess,
  onNavigate,
}: {
  mode: 'login' | 'register';
  onSuccess: (user: PublicUser) => void;
  onNavigate: (path: string) => void;
}) {
  const [email, setEmail] = useState(mode === 'login' ? '' : '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setError('');
    setPassword('');
    if (mode === 'register') {
      setEmail('');
    }
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.post<{ user: PublicUser; token?: string }>('/api/auth/login', {
          email,
          password,
          portal: 'customer',
        });
        if (res.token) setAuthToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await api.post<{ user: PublicUser; token?: string }>('/api/auth/register', {
          fullName,
          email,
          phone,
          password,
          city,
        });
        if (res.token) setAuthToken(res.token);
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col lg:flex-row">
      {/* Left luxury editorial image column */}
      <div className="relative hidden lg:flex lg:w-1/2 xl:w-[54%] overflow-hidden bg-[#0A101F]">
        <ResilientImage
          src={GUEST_AUTH_IMAGE}
          alt="HotelPrime Presidential Suite twilight interior"
          className="absolute inset-0 w-full h-full object-cover object-center"
          fallbackTitle="HotelPrime"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/45 to-[#070B14]/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/50 to-transparent" />

        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 w-full">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white transition-colors w-fit cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to HotelPrime
          </button>

          <div className="max-w-md space-y-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              Guest Reservations & Privileges
            </p>
            <h2 className="font-display text-3xl xl:text-4xl font-bold text-white leading-tight tracking-tight">
              Your stays, invoices, and preferences in one place.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Sign in to view upcoming suite reservations, download GST tax invoices, verify check-in ID early, or share feedback on your stay.
            </p>
          </div>
        </div>
      </div>

      {/* Right clean guest auth form column */}
      <div className="flex-1 flex flex-col min-h-screen lg:min-h-0">
        <header className="h-16 px-6 flex items-center justify-between border-b border-slate-800/80 lg:border-b-0">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display text-lg font-bold tracking-tight text-white cursor-pointer"
          >
            HotelPrime
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-10">
          <div className="w-full max-w-[400px]">
            <div className="mb-6">
              <p className="text-xs font-medium text-amber-300 mb-1.5">Guest Portal</p>
              <h1 className="font-display text-2xl font-bold text-white tracking-tight">
                {mode === 'login' ? 'Welcome back' : 'Create your guest account'}
              </h1>
              <p className="text-xs text-slate-400 mt-1.5">
                {mode === 'login'
                  ? 'Sign in with your guest email to manage bookings and invoices.'
                  : 'Register in seconds to book suites and receive instant GST folios.'}
              </p>
            </div>

            {/* Clean switch between /login and /register URLs */}
            <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Guest Sign In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="guest-name" className={labelClass}>
                      Full Name
                    </label>
                    <input
                      id="guest-name"
                      className={inputClass}
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Mehta"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="guest-phone" className={labelClass}>
                        Phone Number
                      </label>
                      <input
                        id="guest-phone"
                        className={inputClass}
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98201 00000"
                      />
                    </div>
                    <div>
                      <label htmlFor="guest-city" className={labelClass}>
                        City
                      </label>
                      <input
                        id="guest-city"
                        className={inputClass}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Mumbai"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="guest-email" className={labelClass}>
                  Guest Email Address
                </label>
                <input
                  id="guest-email"
                  type="email"
                  required
                  autoComplete="email"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label htmlFor="guest-password" className={labelClass}>
                  Password
                </label>
                <input
                  id="guest-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 4}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className={inputClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                />
              </div>

              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button type="submit" disabled={submitting} className={`${btnPrimary} w-full py-2.5`}>
                <KeyRound className="w-3.5 h-3.5" />
                {submitting
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign In to My Stays'
                    : 'Create Guest Account'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="mt-6 pt-5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  Demo guest account available
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('guest@hotelprime.com');
                    setPassword('HotelPrime@2026');
                    setError('');
                  }}
                  className="text-xs font-medium text-violet-300 hover:text-white border border-slate-700 hover:border-violet-500/60 px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Fill Guest Demo
                </button>
              </div>
            )}

            <p className="mt-8 text-center text-xs text-slate-500">
              Hotel staff or administrator?{' '}
              <button
                type="button"
                onClick={() => onNavigate('/admin/login')}
                className="text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Staff Portal Login
              </button>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
