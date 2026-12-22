import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  EmployerProfile,
  JobPosting,
  NotificationAnalytics,
  RankingWeights,
  SafeUser,
} from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface AdminOverview {
  counts: {
    totalUsers: number;
    totalWorkers: number;
    totalEmployers: number;
    verifiedEmployers: number;
    activeJobs: number;
    closedJobs: number;
    totalApplications: number;
    reportedJobs: number;
    syntheticJobs: number;
    syntheticWorkers: number;
  };
  users: SafeUser[];
  employers: EmployerProfile[];
  reportedListings: JobPosting[];
  rankingWeights: RankingWeights;
  storageEngine: string;
  providers: { asr: string; extraction: string; embedding: string; tts: string };
}

export function AdminDashboard() {
  const { user, navigate, logout, toast, refreshStatus } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [notifStats, setNotifStats] = useState<NotificationAnalytics | null>(null);
  const [weights, setWeights] = useState<RankingWeights>({ alpha: 0.4, beta: 0.2, gamma: 0.0, delta: 0.4 });
  const [tab, setTab] = useState<'overview' | 'employers' | 'reported' | 'ranking' | 'notifications'>('overview');

  const load = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [res, analyticsRes] = await Promise.all([
        apiFetch<AdminOverview>('/api/admin/overview'),
        apiFetch<{ analytics: NotificationAnalytics }>('/api/admin/notification-analytics'),
      ]);
      setData(res);
      setWeights(res.rankingWeights);
      setNotifStats(analyticsRes.analytics);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load admin overview.', 'error');
    }
  }, [user, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-[#FBBF24] mx-auto" />
        <h1 className="text-2xl font-bold text-[#0D201E] dark:text-white">Administrator Console</h1>
        <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">
          Sign in with your administrator passcode (or complete first-run setup) to verify employers, review reported listings, and configure ranking weights.
        </p>
        <button
          onClick={() => navigate('auth')}
          className="px-6 py-2.5 rounded-xl bg-[#FBBF24] text-[#0D201E] text-sm font-semibold cursor-pointer"
        >
          Go to Admin Sign In
        </button>
      </div>
    );
  }

  const handleVerify = async (emp: EmployerProfile) => {
    try {
      await apiFetch(`/api/admin/employers/${emp.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verified: !emp.verified }),
      });
      toast(`${emp.companyName} verification updated.`, 'success');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Verification failed.', 'error');
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    try {
      await apiFetch(`/api/admin/jobs/${jobId}`, { method: 'DELETE' });
      toast('Reported listing removed.', 'success');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const weightSum = Number((weights.alpha + weights.beta + weights.gamma + weights.delta).toFixed(2));

  const handleSaveWeights = async () => {
    if (Math.abs(weightSum - 1) > 0.01) {
      toast(`Weights must sum to 1.00 (currently ${weightSum.toFixed(2)}).`, 'error');
      return;
    }
    try {
      await apiFetch('/api/admin/ranking-weights', {
        method: 'PUT',
        body: JSON.stringify(weights),
      });
      await refreshStatus();
      toast('Platform ranking weights updated.', 'success');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update weights.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
            Admin Console · {data?.storageEngine === 'mongodb-atlas' ? 'MongoDB Atlas' : 'Local Demo Store'}
          </p>
          <h1 className="text-3xl font-bold text-[#0D201E] dark:text-white">Platform Administration</h1>
        </div>
        <button
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
              <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Worker Profiles</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{data.counts.totalWorkers}</p>
              <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">{data.counts.syntheticWorkers} synthetic</p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
              <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Employers</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{data.counts.totalEmployers}</p>
              <p className="text-[11px] text-[#0E6F68] dark:text-[#50C2B8]">{data.counts.verifiedEmployers} verified</p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
              <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Active Jobs</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{data.counts.activeJobs}</p>
              <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">{data.counts.syntheticJobs} synthetic</p>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
              <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Reported Listings</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                {data.counts.reportedJobs}
              </p>
              <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">{data.counts.totalApplications} total apps</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#1f3d38] pb-3">
            {[
              { id: 'overview' as const, label: 'Service Status & Users' },
              { id: 'employers' as const, label: `Employers (${data.employers.length})` },
              { id: 'reported' as const, label: `Reported (${data.reportedListings.length})` },
              { id: 'ranking' as const, label: 'Ranking Configuration' },
              { id: 'notifications' as const, label: 'Notification Analytics' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#50C2B8]/20 text-[#0E6F68] dark:text-[#50C2B8]'
                    : 'text-[#47635E] dark:text-[#A7C5BF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-3">
                <h2 className="text-lg font-bold">Configured AI & Storage Services</h2>
                <dl className="divide-y divide-slate-200 dark:divide-[#244640] text-sm">
                  <div className="py-2.5 flex justify-between"><dt className="text-[#47635E] dark:text-[#A7C5BF]">Database</dt><dd className="font-mono text-xs">{data.storageEngine}</dd></div>
                  <div className="py-2.5 flex justify-between"><dt className="text-[#47635E] dark:text-[#A7C5BF]">Speech-to-Text</dt><dd className="font-mono text-xs">{data.providers.asr}</dd></div>
                  <div className="py-2.5 flex justify-between"><dt className="text-[#47635E] dark:text-[#A7C5BF]">Profile Extraction</dt><dd className="font-mono text-xs">{data.providers.extraction}</dd></div>
                  <div className="py-2.5 flex justify-between"><dt className="text-[#47635E] dark:text-[#A7C5BF]">Matching Engine</dt><dd className="font-mono text-xs">{data.providers.embedding}</dd></div>
                  <div className="py-2.5 flex justify-between"><dt className="text-[#47635E] dark:text-[#A7C5BF]">TTS Output</dt><dd className="font-mono text-xs">{data.providers.tts}</dd></div>
                </dl>
              </div>
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 overflow-x-auto">
                <h2 className="text-lg font-bold mb-3">Registered Accounts</h2>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-[#244640] text-[#47635E] dark:text-[#A7C5BF]">
                    <tr><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2">Role</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#244640]">
                    {data.users.slice(0, 12).map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 pr-3 font-medium">{u.name}</td>
                        <td className="py-2 pr-3 font-mono text-[#47635E] dark:text-[#A7C5BF]">{u.email}</td>
                        <td className="py-2 capitalize">{u.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'employers' && (
            <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-[#244640] text-xs text-[#47635E] dark:text-[#A7C5BF]">
                  <tr><th className="py-3 px-4">Company</th><th className="py-3 px-4">Location</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#244640]">
                  {data.employers.map((emp) => (
                    <tr key={emp.id}>
                      <td className="py-3 px-4 font-semibold">{emp.companyName}</td>
                      <td className="py-3 px-4 text-[#47635E] dark:text-[#A7C5BF]">{emp.location}</td>
                      <td className="py-3 px-4">{emp.verified ? 'Verified' : 'Unverified'}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => void handleVerify(emp)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium hover:border-[#50C2B8] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {emp.verified ? 'Revoke' : 'Verify'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'reported' && (
            <div className="space-y-3">
              {data.reportedListings.length === 0 ? (
                <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">No reported listings at this time.</p>
              ) : (
                data.reportedListings.map((job) => (
                  <div key={job.id} className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] flex items-start justify-between gap-4">
                    <div>
                      <p className="font-bold">{job.title} · {job.employerName}</p>
                      <p className="text-xs text-[#47635E] dark:text-[#A7C5BF] mt-1">
                        Reports: {job.reportedCount} · Reasons: {(job.reportReasons || []).join('; ')}
                      </p>
                    </div>
                    <button
                      onClick={() => void handleDeleteJob(job.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-400 text-red-500 text-xs font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'ranking' && (
            <div className="max-w-xl rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-5">
              <div>
                <h2 className="text-lg font-bold">Default Hybrid Ranking Weights</h2>
                <p className="text-xs text-[#47635E] dark:text-[#A7C5BF] mt-1">
                  Research paper defaults: α = 0.40, β = 0.20, γ = 0.00, δ = 0.40. Weights must sum to 1.00.
                </p>
              </div>
              {([
                ['alpha', 'Semantic similarity (α)'],
                ['beta', 'Experience compatibility (β)'],
                ['gamma', 'Location compatibility (γ)'],
                ['delta', 'Wage compatibility (δ)'],
              ] as const).map(([key, label]) => (
                <label key={key} className="block text-sm">
                  <div className="flex justify-between mb-1">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums">{weights[key].toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={weights[key]}
                    onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                    className="w-full accent-[#50C2B8]"
                  />
                </label>
              ))}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#244640]">
                <span className={`text-sm font-mono tabular-nums ${Math.abs(weightSum - 1) <= 0.01 ? 'text-[#50C2B8]' : 'text-red-500'}`}>
                  Sum: {weightSum.toFixed(2)}
                </span>
                <button
                  onClick={() => void handleSaveWeights()}
                  className="px-5 py-2 rounded-lg bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer"
                >
                  Save Weights
                </button>
              </div>
            </div>
          )}

          {tab === 'notifications' && notifStats && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#50C2B8]" />
                    Live Notification Analytics
                  </h2>
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                    Real recorded platform alert events (separate from research benchmark evaluations).{' '}
                    {notifStats.vapidConfigured
                      ? 'Web Push VAPID keys are configured.'
                      : 'Web Push VAPID keys are not configured (in-app real-time alerts only).'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Total Generated</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{notifStats.totalGenerated}</p>
                  <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">{notifStats.unreadCount} unread</p>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Nearby Alerts</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
                    {notifStats.nearbyJobAlerts}
                  </p>
                  <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">Location-filtered matches</p>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Click-Through Rate</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                    {notifStats.clickThroughRate}%
                  </p>
                  <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">
                    {notifStats.clickedCount} clicks · {notifStats.applicationsFromNotifications} applications
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Delivery Breakdown</p>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                    {notifStats.deliveredInApp} in-app · {notifStats.deliveredPush} push
                  </p>
                  <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">
                    {notifStats.failedDeliveries} failed · {notifStats.activePushSubscriptions} active subscriptions
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                  <h3 className="text-sm font-semibold mb-4">Alerts by Language</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: 'English', count: notifStats.byLanguage.en },
                          { name: 'Hindi', count: notifStats.byLanguage.hi },
                          { name: 'Telugu', count: notifStats.byLanguage.te },
                        ]}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#2a4d47" opacity={0.3} />
                        <XAxis dataKey="name" stroke="#A7C5BF" fontSize={12} />
                        <YAxis stroke="#A7C5BF" fontSize={12} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#50C2B8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                  <h3 className="text-sm font-semibold mb-4">Alerts by Category</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={Object.entries(notifStats.byCategory).map(([name, count]) => ({
                          name: name.replace(/_/g, ' '),
                          count,
                        }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#2a4d47" opacity={0.3} />
                        <XAxis dataKey="name" stroke="#A7C5BF" fontSize={11} />
                        <YAxis stroke="#A7C5BF" fontSize={12} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#FBBF24" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
