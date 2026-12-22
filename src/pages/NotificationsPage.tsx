import React, { useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  Briefcase,
  Check,
  CheckCheck,
  ExternalLink,
  MapPin,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import {
  buildGoogleMapsUrl,
  formatRelativeTimestamp,
  isRecentlyPosted,
  localizeLocation,
  NOTIFICATION_UI_LABELS,
} from '../../shared/notifications.ts';
import type { NotificationRecord } from '../../shared/types.ts';
import { NotificationSettingsPanel } from '../components/NotificationSettingsPanel.tsx';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

type TabKey = 'all' | 'new_jobs' | 'nearby_jobs' | 'application_updates' | 'interview_alerts';

export function NotificationsPage() {
  const {
    user,
    lang,
    notifications,
    unreadCount,
    savedJobIds,
    applications,
    toggleSaveJob,
    refreshWorkerData,
    markNotificationRead,
    markNotificationClicked,
    markAllNotificationsRead,
    deleteNotification,
    clearReadNotifications,
    openJobDetails,
    speak,
    toast,
    navigate,
  } = useApp();

  const labels = NOTIFICATION_UI_LABELS[lang];
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);

  const appliedJobIds = useMemo(() => new Set(applications.map((a) => a.jobId)), [applications]);

  const filtered = useMemo(() => {
    if (activeTab === 'new_jobs') {
      return notifications.filter(
        (n) => n.notification_type === 'new_job' || n.notification_type === 'nearby_job' || n.type === 'job',
      );
    }
    if (activeTab === 'nearby_jobs') {
      return notifications.filter((n) => n.is_nearby === true || n.notification_type === 'nearby_job');
    }
    if (activeTab === 'application_updates') {
      return notifications.filter(
        (n) =>
          n.notification_type === 'application_update' ||
          n.notification_type === 'hiring_confirmation' ||
          n.notification_type === 'employer_response' ||
          (n.type === 'application' && n.notification_type !== 'interview_alert'),
      );
    }
    if (activeTab === 'interview_alerts') {
      return notifications.filter((n) => n.notification_type === 'interview_alert');
    }
    return notifications;
  }, [notifications, activeTab]);

  const hasRead = notifications.some((n) => n.read);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Bell className="w-10 h-10 mx-auto text-[#50C2B8]" />
        <h1 className="text-2xl font-bold text-[#0D201E] dark:text-white">{labels.title}</h1>
        <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">
          Sign in to receive smart job alerts, nearby job openings, and real-time application updates.
        </p>
        <button
          type="button"
          onClick={() => navigate('auth')}
          className="px-5 py-2.5 rounded-lg bg-[#50C2B8] text-[#0D201E] font-semibold text-sm hover:bg-[#3eb0a6] cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleApplyFromNotification = async (item: NotificationRecord) => {
    if (!item.job_id) return;
    if (user.role !== 'worker') {
      toast('Sign in as a worker to apply for jobs.', 'info');
      return;
    }
    setApplyingJobId(item.job_id);
    try {
      await markNotificationClicked(item.id);
      await apiFetch('/api/worker/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: item.job_id,
          matchPercentage: item.match_score ?? 0,
        }),
      });
      await refreshWorkerData();
      toast('Application submitted successfully.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to apply.', 'error');
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleListen = (item: NotificationRecord) => {
    const parts = [item.title, item.message];
    if (item.job_location) parts.push(`${localizeLocation(item.job_location, lang)}`);
    void speak(parts.join('. '), item.language || lang);
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'all', label: labels.all },
    { key: 'new_jobs', label: labels.newJobs },
    { key: 'nearby_jobs', label: labels.nearbyJobs },
    { key: 'application_updates', label: labels.applicationUpdates },
    { key: 'interview_alerts', label: labels.interviewAlerts },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0D201E] dark:text-white flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-[#50C2B8]" />
            {labels.title}
            {unreadCount > 0 && (
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FBBF24] text-[#0D201E]">
                {unreadCount}
              </span>
            )}
          </h1>
          <p className="mt-1 text-sm text-[#47635E] dark:text-[#A7C5BF]">{labels.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white hover:bg-slate-100 dark:hover:bg-[#19332F] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#50C2B8]" />
              {labels.markAllRead}
            </button>
          )}
          {hasRead && (
            <button
              type="button"
              onClick={() => void clearReadNotifications()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#2a4d47] text-[#47635E] dark:text-[#A7C5BF] hover:bg-slate-100 dark:hover:bg-[#19332F] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {labels.clearRead}
            </button>
          )}
          {user.role === 'worker' && (
            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                showSettings
                  ? 'bg-[#50C2B8] text-[#0D201E]'
                  : 'border border-[#50C2B8]/60 text-[#0E6F68] dark:text-[#50C2B8] hover:bg-[#50C2B8]/10'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              {labels.settingsTitle}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Worker Preferences */}
      {showSettings && user.role === 'worker' && (
        <NotificationSettingsPanel onSaved={() => setShowSettings(false)} />
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200 dark:border-[#2a4d47]">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#50C2B8] text-[#0D201E] dark:text-white'
                  : 'border-transparent text-[#47635E] dark:text-[#A7C5BF] hover:text-[#0D201E] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Notification Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2a4d47] py-14 px-6 text-center space-y-2">
          <Bell className="w-8 h-8 mx-auto text-[#47635E] dark:text-[#A7C5BF] opacity-60" />
          <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">{labels.empty}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isJobAlert = Boolean(item.job_id && (item.type === 'job' || item.job_title));
            const isApplied = item.job_id ? appliedJobIds.has(item.job_id) : false;
            const isSaved = item.job_id ? savedJobIds.includes(item.job_id) : false;
            const isNewPost = isRecentlyPosted(item.createdAt, 48);

            return (
              <article
                key={item.id}
                className={`rounded-2xl border p-5 transition-colors ${
                  !item.read
                    ? 'bg-white dark:bg-[#19332F] border-[#50C2B8]/60 shadow-sm'
                    : 'bg-white/80 dark:bg-[#132926] border-slate-200 dark:border-[#24443e]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-[#FBBF24]" aria-label="Unread" />
                      )}
                      <h2 className="text-base font-semibold text-[#0D201E] dark:text-white">
                        {item.title}
                      </h2>
                      {isNewPost && (
                        <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#FBBF24]/20 text-amber-700 dark:text-[#FBBF24]">
                          {labels.newBadge}
                        </span>
                      )}
                      {item.is_nearby && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#50C2B8]/20 text-[#0E6F68] dark:text-[#50C2B8]">
                          Nearby
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                      {formatRelativeTimestamp(item.createdAt, lang)} ·{' '}
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {item.match_score != null && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#50C2B8]/15 text-[#0E6F68] dark:text-[#50C2B8] text-sm font-bold tabular-nums">
                      <Sparkles className="w-4 h-4" />
                      {labels.matchLabel}: {item.match_score}%
                    </div>
                  )}
                </div>

                <p className="mt-3 text-sm text-[#324D48] dark:text-[#D1E4DF] leading-relaxed">
                  {item.message}
                </p>

                {/* Structured job metadata */}
                {isJobAlert && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 dark:bg-[#0D201E]/70 border border-slate-200/80 dark:border-[#24443e] p-3.5 text-xs">
                    {item.job_title && (
                      <div>
                        <span className="text-[#47635E] dark:text-[#A7C5BF] block">Job &amp; Company</span>
                        <span className="font-semibold text-[#0D201E] dark:text-white">
                          {item.job_title}
                        </span>
                        {item.employer_name && (
                          <span className="block text-[#47635E] dark:text-[#A7C5BF]">{item.employer_name}</span>
                        )}
                      </div>
                    )}
                    {item.job_location && (
                      <div>
                        <span className="text-[#47635E] dark:text-[#A7C5BF] block">Location &amp; Distance</span>
                        <span className="font-semibold text-[#0D201E] dark:text-white">
                          {localizeLocation(item.job_location, lang)}
                        </span>
                        <span className="block text-[#47635E] dark:text-[#A7C5BF]">
                          {item.distance_km != null
                            ? `${item.distance_km} km ${labels.distanceFromYou}`
                            : labels.distanceUnavailable}
                        </span>
                      </div>
                    )}
                    {(item.salary_min != null || item.salary_max != null) && (
                      <div>
                        <span className="text-[#47635E] dark:text-[#A7C5BF] block">{labels.salaryLabel}</span>
                        <span className="font-semibold text-[#0D201E] dark:text-white tabular-nums">
                          {item.salary_min != null && item.salary_max != null && item.salary_min !== item.salary_max
                            ? `₹${item.salary_min.toLocaleString('en-IN')}–₹${item.salary_max.toLocaleString('en-IN')}`
                            : `₹${(item.salary_min ?? item.salary_max ?? 0).toLocaleString('en-IN')}/mo`}
                        </span>
                      </div>
                    )}
                    {(item.required_experience_years != null || item.vacancies != null) && (
                      <div>
                        <span className="text-[#47635E] dark:text-[#A7C5BF] block">
                          {labels.experienceLabel} / {labels.vacanciesLabel}
                        </span>
                        <span className="font-semibold text-[#0D201E] dark:text-white inline-flex items-center gap-2">
                          <span>{item.required_experience_years ?? 0} yrs</span>
                          {item.vacancies != null && (
                            <span className="inline-flex items-center gap-0.5 text-[#47635E] dark:text-[#A7C5BF]">
                              <Users className="w-3 h-3" /> {item.vacancies}
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {item.matching_skills && item.matching_skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF] mr-1">Matching skills:</span>
                    {item.matching_skills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded-md bg-[#50C2B8]/15 text-[#0E6F68] dark:text-[#50C2B8] font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action buttons */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#24443e] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.job_id && (
                      <button
                        type="button"
                        onClick={() => {
                          void markNotificationClicked(item.id);
                          openJobDetails(item.job_id!);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0D201E] dark:bg-[#0D201E] text-white border border-slate-700 dark:border-[#2a4d47] hover:border-[#50C2B8] cursor-pointer"
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        {labels.viewJob}
                      </button>
                    )}

                    {item.job_id && user.role === 'worker' && (
                      <button
                        type="button"
                        disabled={isApplied || applyingJobId === item.job_id}
                        onClick={() => void handleApplyFromNotification(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6] disabled:opacity-60 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {isApplied ? labels.applied : labels.applyNow}
                      </button>
                    )}

                    {item.job_location && (
                      <a
                        href={buildGoogleMapsUrl(item.job_location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white hover:border-[#50C2B8] transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#50C2B8]" />
                        {labels.viewLocation}
                        <ExternalLink className="w-3 h-3 opacity-70" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleListen(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white hover:border-[#50C2B8] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#FBBF24]" />
                      {labels.listen}
                    </button>

                    {item.job_id && (
                      <button
                        type="button"
                        onClick={() => void toggleSaveJob(item.job_id!)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                          isSaved
                            ? 'border-[#FBBF24]/70 text-amber-700 dark:text-[#FBBF24] bg-[#FBBF24]/10'
                            : 'border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white hover:border-[#FBBF24]/70'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                        {isSaved ? labels.saved : labels.saveJob}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(item.id)}
                        className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline px-2 py-1 cursor-pointer"
                      >
                        {labels.markRead}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteNotification(item.id)}
                      aria-label={labels.deleteBtn}
                      className="p-1.5 rounded-lg text-[#47635E] dark:text-[#A7C5BF] hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
