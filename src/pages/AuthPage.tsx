import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { HYDERABAD_LOCATIONS } from '../../shared/math.ts';
import type { SafeUser } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

export function AuthPage() {
  const { lang, mode, loginSuccess, toast } = useApp();
  const [tab, setTab] = useState<'login' | 'register' | 'admin'>('login');
  const [role, setRole] = useState<'worker' | 'employer'>('worker');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [location, setLocation] = useState('Madhapur');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminStatus, setAdminStatus] = useState<{ envConfigured: boolean; claimed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<{ envConfigured: boolean; claimed: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await loginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          name,
          role,
          preferredLanguage: lang,
          companyName: role === 'employer' ? companyName : undefined,
          location,
        }),
      });
      await loginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const needsClaim = adminStatus && !adminStatus.envConfigured && !adminStatus.claimed;
      const endpoint = needsClaim ? '/api/auth/claim-admin' : '/api/auth/admin-login';
      const res = await apiFetch<{ token: string; user: SafeUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ passcode: adminPasscode }),
      });
      if (needsClaim) {
        toast('Admin password initialized and locked to this account.', 'success');
      }
      await loginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-[#0D201E] dark:text-white">Account Access</h1>
        <p className="mt-1.5 text-sm text-[#47635E] dark:text-[#A7C5BF]">
          Sign in as a worker, employer, or platform administrator.
        </p>

        {/* Segmented tabs */}
        <div className="mt-6 grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F4F7F6] dark:bg-[#0D201E]">
          {[
            { id: 'login' as const, label: 'Sign In' },
            { id: 'register' as const, label: 'Register' },
            { id: 'admin' as const, label: 'Admin' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setError(null);
              }}
              className={`py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-[#19332F] text-[#0D201E] dark:text-[#50C2B8]'
                  : 'text-[#47635E] dark:text-[#A7C5BF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="mt-5 p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-200">
            {error}
          </div>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold hover:bg-[#3eb0a6] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Signing in...' : 'Sign In'}
            </button>

            {mode === 'demo' && (
              <div className="pt-4 border-t border-slate-200 dark:border-[#244640] space-y-2">
                <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                  Demo Mode accounts (fill credentials to test roles):
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('worker@demo.kaamsaathi.local');
                      setPassword('WorkerDemo123!');
                    }}
                    className="py-2 px-3 rounded-lg text-xs font-medium bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-200 dark:border-[#2a4d47] hover:border-[#50C2B8] cursor-pointer"
                  >
                    Fill Demo Worker
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('employer@demo.kaamsaathi.local');
                      setPassword('EmployerDemo123!');
                    }}
                    className="py-2 px-3 rounded-lg text-xs font-medium bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-200 dark:border-[#2a4d47] hover:border-[#50C2B8] cursor-pointer"
                  >
                    Fill Demo Employer
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(['worker', 'employer'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                    role === r
                      ? 'bg-[#50C2B8]/15 border-[#50C2B8] text-[#0E6F68] dark:text-[#50C2B8]'
                      : 'border-slate-300 dark:border-[#2a4d47] text-[#47635E] dark:text-[#A7C5BF]'
                  }`}
                >
                  {r === 'worker' ? 'Worker Account' : 'Employer Account'}
                </button>
              ))}
            </div>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Full Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              />
            </label>
            {role === 'employer' && (
              <label className="block text-sm">
                <span className="text-[#47635E] dark:text-[#A7C5BF]">Company Name</span>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
                />
              </label>
            )}
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Primary Location</span>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              >
                {Object.keys(HYDERABAD_LOCATIONS).map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Password (min 6 characters)</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold hover:bg-[#3eb0a6] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Creating account...' : 'Create Account'}
            </button>
            <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
              Admin accounts cannot be self-registered publicly.
            </p>
          </form>
        )}

        {tab === 'admin' && (
          <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-200 dark:border-[#2a4d47] flex items-start gap-2.5 text-xs text-[#47635E] dark:text-[#A7C5BF]">
              <ShieldCheck className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
              <span>
                {adminStatus?.envConfigured
                  ? 'Server ADMIN_PASSCODE is active. Enter it below to access the Admin Console.'
                  : adminStatus?.claimed
                    ? 'Admin password has been claimed. Enter it below to sign in.'
                    : 'First-run admin setup: choose a password (8+ characters) to lock administrator access for this instance.'}
              </span>
            </div>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">
                {adminStatus && !adminStatus.envConfigured && !adminStatus.claimed
                  ? 'Set Admin Password (8+ chars)'
                  : 'Admin Passcode'}
              </span>
              <input
                type="password"
                required
                minLength={8}
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                className="mt-1 w-full px-3.5 py-2.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[#FBBF24] text-[#0D201E] text-sm font-semibold hover:bg-[#f5b414] disabled:opacity-60 cursor-pointer"
            >
              {busy
                ? 'Verifying...'
                : adminStatus && !adminStatus.envConfigured && !adminStatus.claimed
                  ? 'Claim Admin Access'
                  : 'Sign In as Admin'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
