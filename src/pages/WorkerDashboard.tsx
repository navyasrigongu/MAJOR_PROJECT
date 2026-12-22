import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ExternalLink,
  LogOut,
  MapPin,
  Mic,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { HYDERABAD_LOCATIONS, OCCUPATIONS } from '../../shared/math.ts';
import {
  buildGoogleMapsUrl,
  formatRelativeTimestamp,
  localizeLocation,
  NOTIFICATION_UI_LABELS,
} from '../../shared/notifications.ts';
import type { JobPosting, RankedJob } from '../../shared/types.ts';
import { NotificationSettingsPanel } from '../components/NotificationSettingsPanel.tsx';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface FeedJob extends RankedJob {
  distanceKm: number | null;
  isNew: boolean;
}

interface WorkerJobFeedsResponse {
  referenceLocation: string | null;
  hasDetectedGps: boolean;
  recommendedJobs: FeedJob[];
  highMatchJobs: FeedJob[];
  nearbyJobs: FeedJob[];
  recentJobs: FeedJob[];
}

export function WorkerDashboard() {
  const {
    user,
    lang,
    workerProfile,
    applications,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    refreshWorkerData,
    openJobDetails,
    navigate,
    logout,
    toast,
    t,
  } = useApp();
  const labels = NOTIFICATION_UI_LABELS[lang];

  const [savedJobs, setSavedJobs] = useState<JobPosting[]>([]);
  const [feeds, setFeeds] = useState<WorkerJobFeedsResponse | null>(null);
  const [feedsLoading, setFeedsLoading] = useState(false);
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'discover' | 'applications' | 'saved' | 'notifications' | 'settings'>('overview');

  // Inline feed filters
  const [filterLocation, setFilterLocation] = useState('All');
  const [filterOccupation, setFilterOccupation] = useState('All');
  const [filterMinSalary, setFilterMinSalary] = useState('');
  const [filterPostedDays, setFilterPostedDays] = useState('');
  const [filterMinMatch, setFilterMinMatch] = useState('');
  const [filterMaxDist, setFilterMaxDist] = useState('');

  const appliedJobIds = useMemo(() => new Set(applications.map((a) => a.jobId)), [applications]);

  const loadFeeds = useCallback(async () => {
    if (!user || user.role !== 'worker') return;
    setFeedsLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterLocation !== 'All') qs.set('location', filterLocation);
      if (filterOccupation !== 'All') qs.set('occupation', filterOccupation);
      if (filterMinSalary) qs.set('minSalary', filterMinSalary);
      if (filterPostedDays) qs.set('postedWithinDays', filterPostedDays);
      if (filterMinMatch) qs.set('minMatch', filterMinMatch);
      if (filterMaxDist) qs.set('maxDistanceKm', filterMaxDist);
      const res = await apiFetch<WorkerJobFeedsResponse>(`/api/worker/job-feeds?${qs.toString()}`);
      setFeeds(res);
    } catch {
      // Keep UI usable
    } finally {
      setFeedsLoading(false);
    }
  }, [user, filterLocation, filterOccupation, filterMinSalary, filterPostedDays, filterMinMatch, filterMaxDist]);

  useEffect(() => {
    if (user?.role === 'worker') {
      void apiFetch<{ jobs: JobPosting[] }>('/api/worker/saved-jobs')
        .then((res) => setSavedJobs(res.jobs))
        .catch(() => {});
      void loadFeeds();
    }
  }, [user, loadFeeds]);

  if (!user || user.role !== 'worker') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#0D201E] dark:text-white">Worker Dashboard</h1>
        <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">
          Sign in with a worker account to manage your voice profile, saved jobs, alerts, and applications.
        </p>
        <div className="flex justify-center gap-3">
          <button
            onClick={() => navigate('auth')}
            className="px-6 py-2.5 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer"
          >
            Sign In / Register
          </button>
          <button
            onClick={() => navigate('voice')}
            className="px-6 py-2.5 rounded-xl border border-slate-300 dark:border-[#2a4d47] text-sm font-medium cursor-pointer"
          >
            Try Voice Input
          </button>
        </div>
      </div>
    );
  }

  const handleApplyDirect = async (job: FeedJob) => {
    if (appliedJobIds.has(job.id)) return;
    setApplyingJobId(job.id);
    try {
      await apiFetch('/api/worker/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: job.id,
          matchPercentage: job.score.matchPercentage,
        }),
      });
      await refreshWorkerData();
      toast(`Applied to ${job.title}.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to apply.', 'error');
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiFetch('/api/auth/account', { method: 'DELETE' });
      logout();
      toast('Your personal profile and records were deleted.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete account.', 'error');
    }
  };

  const renderJobMiniCard = (job: FeedJob) => {
    const isApplied = appliedJobIds.has(job.id);
    return (
      <div
        key={job.id}
        className="p-4 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] flex flex-col justify-between gap-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="font-semibold text-sm text-[#0D201E] dark:text-white truncate">{job.title}</p>
                {job.isNew && (
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#FBBF24]/20 text-amber-700 dark:text-[#FBBF24]">
                    {labels.newBadge}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                {job.employerName} · {localizeLocation(job.location, lang)}
              </p>
            </div>
            <span className="inline-flex items-center gap-0.5 text-xs font-bold font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8] shrink-0">
              <Sparkles className="w-3 h-3" />
              {job.score.matchPercentage}%
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#47635E] dark:text-[#A7C5BF]">
            <span className="font-mono font-semibold tabular-nums text-[#0D201E] dark:text-white">
              ₹{job.offeredWage.toLocaleString('en-IN')}/mo
            </span>
            <span>{job.requiredExperienceYears} yrs exp</span>
            {job.distanceKm != null && (
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="w-3 h-3" /> {job.distanceKm} km
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-[#244640]">
          <button
            type="button"
            disabled={isApplied || applyingJobId === job.id}
            onClick={() => void handleApplyDirect(job)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6] disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-3 h-3" />
            {isApplied ? labels.applied : labels.applyNow}
          </button>
          <button
            type="button"
            onClick={() => openJobDetails(job.id)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#2a4d47] hover:border-[#50C2B8] cursor-pointer"
          >
            Details
          </button>
          <a
            href={buildGoogleMapsUrl(job.location)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[#0E6F68] dark:text-[#50C2B8] hover:underline"
          >
            Map <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8]">Worker Workspace</p>
          <h1 className="text-3xl font-bold text-[#0D201E] dark:text-white">
            Welcome, {workerProfile?.name || user.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate('voice')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#50C2B8] text-[#0D201E] text-xs font-semibold cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            Update Voice Profile
          </button>
          <button
            onClick={() => navigate('notifications')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-[#50C2B8]" />
            Alert Centre {unreadCount > 0 ? `(${unreadCount})` : ''}
          </button>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.nav.logout}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#1f3d38] pb-3">
        {[
          { id: 'overview' as const, label: 'Profile Overview' },
          { id: 'discover' as const, label: 'New & Nearby Jobs' },
          { id: 'applications' as const, label: `My Applications (${applications.length})` },
          { id: 'saved' as const, label: `Saved Jobs (${savedJobs.length})` },
          { id: 'notifications' as const, label: `Notifications (${unreadCount})` },
          { id: 'settings' as const, label: 'Alert Settings' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              tab === item.id
                ? 'bg-[#50C2B8]/20 text-[#0E6F68] dark:text-[#50C2B8]'
                : 'text-[#47635E] dark:text-[#A7C5BF] hover:text-[#0D201E] dark:hover:text-white'
            }`}
          >
            {item.id === 'settings' && <Settings className="w-3.5 h-3.5" />}
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-4">
              <h2 className="text-lg font-bold">Structured Worker Profile</h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Occupation</span><p className="font-semibold">{workerProfile?.occupation || 'Not set'}</p></div>
                <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Experience</span><p className="font-mono font-semibold tabular-nums">{workerProfile?.experience_years ?? 'Not set'} {workerProfile?.experience_years !== null ? 'years' : ''}</p></div>
                <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Location</span><p className="font-semibold">{workerProfile?.location || 'Not set'}</p></div>
                <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Expected Wage</span><p className="font-mono font-semibold tabular-nums">{workerProfile?.wage_expectation ? `₹${workerProfile.wage_expectation.toLocaleString('en-IN')}/mo` : 'Not set'}</p></div>
                <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Preferred Language</span><p className="font-semibold">{workerProfile?.language || 'English'}</p></div>
                <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Skills</span><p className="font-medium">{workerProfile?.skills?.length ? workerProfile.skills.join(' · ') : 'None listed'}</p></div>
              </div>
              {workerProfile?.transcript && (
                <div className="pt-4 border-t border-slate-200 dark:border-[#244640]">
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Latest Transcript</p>
                  <p className="mt-1 text-sm italic text-[#0D201E] dark:text-white/90">&ldquo;{workerProfile.transcript}&rdquo;</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Latest Notifications</h2>
                <button
                  onClick={() => navigate('notifications')}
                  className="text-xs font-semibold text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              <div className="space-y-2.5">
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">No notifications yet.</p>
                ) : (
                  notifications.slice(0, 3).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => (n.job_id ? openJobDetails(n.job_id) : navigate('notifications'))}
                      className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-[#0D201E]/60 border border-slate-200/80 dark:border-[#244640] hover:border-[#50C2B8]/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0D201E] dark:text-white truncate">{n.title}</p>
                        <span className="text-[10px] text-[#47635E] dark:text-[#A7C5BF] shrink-0">
                          {formatRelativeTimestamp(n.createdAt, lang)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF] line-clamp-2 mt-0.5">{n.message}</p>
                    </button>
                  ))
                )}
              </div>
              <div className="pt-4 border-t border-slate-200 dark:border-[#244640] space-y-2">
                <p className="text-xs font-medium text-[#0D201E] dark:text-white">Privacy Controls</p>
                <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                  Raw voice recordings are not stored on the server. You can delete your account data anytime.
                </p>
                <button
                  onClick={() => void handleDeleteAccount()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete my account and profile data
                </button>
              </div>
            </div>
          </div>

          {feeds && feeds.nearbyJobs.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0D201E] dark:text-white">
                  New Jobs Near You {feeds.referenceLocation ? `(${localizeLocation(feeds.referenceLocation, lang)})` : ''}
                </h2>
                <button
                  onClick={() => setTab('discover')}
                  className="text-xs font-semibold text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
                >
                  Explore all feeds
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {feeds.nearbyJobs.slice(0, 4).map(renderJobMiniCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'discover' && (
        <div className="space-y-8">
          {/* Filter Bar */}
          <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <select
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]"
            >
              <option value="All">All Locations</option>
              {Object.keys(HYDERABAD_LOCATIONS).map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
            <select
              value={filterOccupation}
              onChange={(e) => setFilterOccupation(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]"
            >
              <option value="All">All Occupations</option>
              {OCCUPATIONS.map((occ) => (
                <option key={occ} value={occ}>{occ}</option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              step={1000}
              placeholder="Min Salary (₹)"
              value={filterMinSalary}
              onChange={(e) => setFilterMinSalary(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]"
            />
            <select
              value={filterMaxDist}
              onChange={(e) => setFilterMaxDist(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]"
            >
              <option value="">Default Radius</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="20">Within 20 km</option>
              <option value="50">Within 50 km</option>
              <option value="any">Anywhere</option>
            </select>
            <select
              value={filterPostedDays}
              onChange={(e) => setFilterPostedDays(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]"
            >
              <option value="">Any Time</option>
              <option value="1">Last 24 hours</option>
              <option value="3">Last 3 days</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
            <input
              type="number"
              min={0}
              max={100}
              step={5}
              placeholder="Min Match %"
              value={filterMinMatch}
              onChange={(e) => setFilterMinMatch(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]"
            />
          </div>

          {feedsLoading && (
            <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Updating job feeds...</p>
          )}

          {feeds && (
            <div className="space-y-8">
              <section className="space-y-3">
                <h2 className="text-lg font-bold">New Jobs Near You</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {feeds.nearbyJobs.length === 0 ? (
                    <p className="text-xs text-[#47635E] dark:text-[#A7C5BF] col-span-full">No jobs match this distance radius yet.</p>
                  ) : (
                    feeds.nearbyJobs.map(renderJobMiniCard)
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-lg font-bold">High Match Opportunities</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {feeds.highMatchJobs.length === 0 ? (
                    <p className="text-xs text-[#47635E] dark:text-[#A7C5BF] col-span-full">No jobs exceed your minimum match threshold right now.</p>
                  ) : (
                    feeds.highMatchJobs.map(renderJobMiniCard)
                  )}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-lg font-bold">Recently Added Jobs</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {feeds.recentJobs.map(renderJobMiniCard)}
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-lg font-bold">Recommended Jobs</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {feeds.recommendedJobs.map(renderJobMiniCard)}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {tab === 'applications' && (
        <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] overflow-x-auto">
          {applications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#47635E] dark:text-[#A7C5BF]">
              No applications submitted yet. Browse recommended jobs to apply.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-[#244640] text-xs text-[#47635E] dark:text-[#A7C5BF]">
                <tr>
                  <th className="py-3 px-4">Job Title</th>
                  <th className="py-3 px-4">Employer</th>
                  <th className="py-3 px-4 text-right">Match</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#244640]">
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3.5 px-4 font-semibold">{app.jobTitle}</td>
                    <td className="py-3.5 px-4 text-[#47635E] dark:text-[#A7C5BF]">{app.employerName}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
                      {app.matchPercentage}%
                    </td>
                    <td className="py-3.5 px-4 font-medium">{t.statuses[app.status]}</td>
                    <td className="py-3.5 px-4 text-xs text-[#47635E] dark:text-[#A7C5BF] font-mono tabular-nums">
                      {app.updatedAt.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'saved' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedJobs.length === 0 ? (
            <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">No saved jobs yet.</p>
          ) : (
            savedJobs.map((job) => (
              <div key={job.id} className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
                <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">{job.employerName} · {job.location}</p>
                <p className="mt-1 font-bold text-[#0D201E] dark:text-white">{job.title}</p>
                <p className="mt-1 text-sm font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
                  ₹{job.offeredWage.toLocaleString('en-IN')}/month
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => navigate('notifications')}
              className="text-xs font-semibold text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
            >
              Open Full Alert Centre →
            </button>
            {unreadCount > 0 && (
              <button
                onClick={() => void markAllNotificationsRead()}
                className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
              >
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">No notifications.</p>
          ) : (
            notifications.slice(0, 10).map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border ${
                  n.read
                    ? 'bg-white/70 dark:bg-[#132926] border-slate-200 dark:border-[#1f3d38]'
                    : 'bg-white dark:bg-[#19332F] border-[#50C2B8]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <Bell className="w-4 h-4 text-[#50C2B8] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs text-[#47635E] dark:text-[#A7C5BF] mt-0.5">{n.message}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#47635E] dark:text-[#A7C5BF] whitespace-nowrap">
                    {formatRelativeTimestamp(n.createdAt, lang)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <NotificationSettingsPanel onSaved={() => void loadFeeds()} />
      )}
    </div>
  );
}
