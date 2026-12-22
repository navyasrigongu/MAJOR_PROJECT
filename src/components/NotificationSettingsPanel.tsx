import React, { useEffect, useState } from 'react';
import { BellRing, Check, Loader2, LocateFixed, MapPin, Save, Volume2 } from 'lucide-react';
import { HYDERABAD_LOCATIONS, OCCUPATIONS } from '../../shared/math.ts';
import {
  DEFAULT_MIN_MATCH_SCORE,
  localizeLocation,
  localizeOccupation,
  NOTIFICATION_RADIUS_OPTIONS,
  NOTIFICATION_UI_LABELS,
} from '../../shared/notifications.ts';
import type { LanguageCode, NotificationPreferencesRecord } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import {
  detectCurrentLocationOnce,
  disableWebPushSubscription,
  enableWebPushSubscription,
  getBrowserNotificationPermission,
  type BrowserPushState,
} from '../lib/push.ts';

const LOCATION_LIST = Object.keys(HYDERABAD_LOCATIONS);

export function NotificationSettingsPanel({ onSaved }: { onSaved?: () => void }) {
  const {
    user,
    lang,
    workerProfile,
    notificationPrefs,
    vapidConfigured,
    updateNotificationPrefs,
    toast,
  } = useApp();
  const labels = NOTIFICATION_UI_LABELS[lang];

  const [draft, setDraft] = useState<NotificationPreferencesRecord>(() => ({
    worker_id: user?.id || '',
    preferred_language: notificationPrefs?.preferred_language || lang,
    preferred_locations:
      notificationPrefs?.preferred_locations || (workerProfile?.location ? [workerProfile.location] : []),
    preferred_job_categories:
      notificationPrefs?.preferred_job_categories || (workerProfile?.occupation ? [workerProfile.occupation] : []),
    maximum_distance_km: notificationPrefs?.maximum_distance_km ?? 20,
    minimum_salary: notificationPrefs?.minimum_salary ?? null,
    minimum_match_score: notificationPrefs?.minimum_match_score ?? DEFAULT_MIN_MATCH_SCORE,
    push_enabled: notificationPrefs?.push_enabled ?? false,
    nearby_alerts_enabled: notificationPrefs?.nearby_alerts_enabled ?? true,
    new_job_alerts_enabled: notificationPrefs?.new_job_alerts_enabled ?? true,
    audio_enabled: notificationPrefs?.audio_enabled ?? false,
    notification_frequency: notificationPrefs?.notification_frequency ?? 'instant',
    detected_lat: notificationPrefs?.detected_lat ?? null,
    detected_lon: notificationPrefs?.detected_lon ?? null,
    manual_location: notificationPrefs?.manual_location ?? workerProfile?.location ?? null,
    updated_at: notificationPrefs?.updated_at ?? new Date().toISOString(),
  }));

  const [saving, setSaving] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushState, setPushState] = useState<BrowserPushState>(() => getBrowserNotificationPermission());
  const [pushNote, setPushNote] = useState<string>('');

  useEffect(() => {
    if (notificationPrefs) {
      setDraft(notificationPrefs);
    }
  }, [notificationPrefs]);

  if (!user || user.role !== 'worker') return null;

  const toggleItem = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const handleDetectLocation = async () => {
    setDetectingGps(true);
    try {
      const coords = await detectCurrentLocationOnce();
      setDraft((prev) => ({
        ...prev,
        detected_lat: coords.lat,
        detected_lon: coords.lon,
      }));
      toast(`Location detected (${coords.lat.toFixed(3)}, ${coords.lon.toFixed(3)}). Save preferences to apply.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to detect location.', 'info');
    } finally {
      setDetectingGps(false);
    }
  };

  const handleTogglePush = async () => {
    setPushLoading(true);
    try {
      if (draft.push_enabled) {
        await disableWebPushSubscription();
        setDraft((prev) => ({ ...prev, push_enabled: false }));
        setPushNote('Push alerts disabled on this device.');
        toast('Push alerts disabled.', 'info');
      } else {
        const res = await enableWebPushSubscription();
        setPushState(res.permission);
        setPushNote(res.message);
        if (res.ok) {
          setDraft((prev) => ({ ...prev, push_enabled: true }));
          toast(res.message, 'success');
        } else {
          toast(res.message, 'info');
        }
      }
    } finally {
      setPushLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateNotificationPrefs(draft);
      toast('Notification preferences saved.', 'success');
      onSaved?.();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#2a4d47] p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#0D201E] dark:text-white flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#50C2B8]" />
            {labels.settingsTitle}
          </h3>
          <p className="mt-1 text-xs text-[#47635E] dark:text-[#A7C5BF]">
            Location and match threshold filter which job alerts you receive without altering the hybrid ranking formula (R = 0.40S + 0.20E + 0.00L + 0.40W).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#50C2B8] text-[#0D201E] text-sm font-semibold hover:bg-[#3eb0a6] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Preferences
        </button>
      </div>

      {/* Alert toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-[#2a4d47] bg-slate-50/70 dark:bg-[#0D201E]/60 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.new_job_alerts_enabled}
            onChange={(e) => setDraft((p) => ({ ...p, new_job_alerts_enabled: e.target.checked }))}
            className="mt-0.5 accent-[#50C2B8] w-4 h-4"
          />
          <div>
            <span className="text-sm font-medium text-[#0D201E] dark:text-white block">New Job Alerts</span>
            <span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Matching openings</span>
          </div>
        </label>

        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-[#2a4d47] bg-slate-50/70 dark:bg-[#0D201E]/60 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.nearby_alerts_enabled}
            onChange={(e) => setDraft((p) => ({ ...p, nearby_alerts_enabled: e.target.checked }))}
            className="mt-0.5 accent-[#50C2B8] w-4 h-4"
          />
          <div>
            <span className="text-sm font-medium text-[#0D201E] dark:text-white block">Nearby Alerts</span>
            <span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Within your radius</span>
          </div>
        </label>

        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-[#2a4d47] bg-slate-50/70 dark:bg-[#0D201E]/60 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.audio_enabled}
            onChange={(e) => setDraft((p) => ({ ...p, audio_enabled: e.target.checked }))}
            className="mt-0.5 accent-[#50C2B8] w-4 h-4"
          />
          <div>
            <span className="text-sm font-medium text-[#0D201E] dark:text-white inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-[#50C2B8]" /> Audio Alerts
            </span>
            <span className="text-xs text-[#47635E] dark:text-[#A7C5BF] block">Speak new alerts aloud</span>
          </div>
        </label>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#2a4d47] bg-slate-50/70 dark:bg-[#0D201E]/60 space-y-2">
          <button
            type="button"
            onClick={() => void handleTogglePush()}
            disabled={pushLoading || pushState === 'unsupported' || pushState === 'denied'}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#50C2B8]/60 text-[#0E6F68] dark:text-[#50C2B8] hover:bg-[#50C2B8]/10 disabled:opacity-50 cursor-pointer"
          >
            {pushLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {draft.push_enabled
              ? labels.pushActive
              : pushState === 'denied'
                ? labels.pushDenied
                : pushState === 'unsupported'
                  ? labels.pushUnsupported
                  : labels.enablePush}
          </button>
          <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF] leading-snug">
            {pushNote ||
              (vapidConfigured
                ? 'Background Web Push server keys are configured.'
                : 'In-app real-time alerts are active. Server VAPID keys are required for background Web Push.')}
          </p>
        </div>
      </div>

      {/* Location & Radius */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-3">
          <label className="text-sm font-medium text-[#0D201E] dark:text-white flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#50C2B8]" />
            Base Location (One-Shot GPS or Manual)
          </label>
          <div className="flex flex-wrap gap-2">
            <select
              value={draft.manual_location || ''}
              onChange={(e) => setDraft((p) => ({ ...p, manual_location: e.target.value || null }))}
              className="flex-1 min-w-[160px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white"
            >
              <option value="">Use profile location</option>
              {LOCATION_LIST.map((loc) => (
                <option key={loc} value={loc}>
                  {localizeLocation(loc, lang)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleDetectLocation()}
              disabled={detectingGps}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#50C2B8]/50 text-[#0E6F68] dark:text-[#50C2B8] hover:bg-[#50C2B8]/10 disabled:opacity-60 cursor-pointer"
            >
              {detectingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
              {labels.detectLocation}
            </button>
          </div>
          {draft.detected_lat != null && draft.detected_lon != null && (
            <div className="flex items-center justify-between text-[11px] text-[#47635E] dark:text-[#A7C5BF]">
              <span>
                Detected coordinates: {draft.detected_lat.toFixed(4)}, {draft.detected_lon.toFixed(4)} (one-time snapshot, no background tracking)
              </span>
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, detected_lat: null, detected_lon: null }))}
                className="text-amber-600 dark:text-[#FBBF24] hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <label className="text-sm font-medium text-[#0D201E] dark:text-white block">
            Notification Radius
          </label>
          <div className="flex flex-wrap gap-2">
            {NOTIFICATION_RADIUS_OPTIONS.map((opt) => {
              const active = draft.maximum_distance_km === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, maximum_distance_km: opt.value }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#50C2B8] text-[#0D201E] border-[#50C2B8]'
                      : 'border-slate-300 dark:border-[#2a4d47] text-[#47635E] dark:text-[#A7C5BF] hover:border-[#50C2B8]/60'
                  }`}
                >
                  {opt.label[lang]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Match threshold, salary, language, frequency */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="min-match-slider" className="font-medium text-[#0D201E] dark:text-white">
              Minimum Match Score
            </label>
            <span className="font-semibold text-[#0E6F68] dark:text-[#50C2B8] tabular-nums">
              {draft.minimum_match_score}%
            </span>
          </div>
          <input
            id="min-match-slider"
            type="range"
            min={0}
            max={95}
            step={5}
            value={draft.minimum_match_score}
            onChange={(e) => setDraft((p) => ({ ...p, minimum_match_score: Number(e.target.value) }))}
            className="w-full accent-[#50C2B8]"
          />
          <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">
            Application alert threshold (default 70%) — not a research benchmark result.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="min-salary-input" className="text-sm font-medium text-[#0D201E] dark:text-white block">
            Minimum Monthly Salary (₹)
          </label>
          <input
            id="min-salary-input"
            type="number"
            min={0}
            step={1000}
            value={draft.minimum_salary ?? ''}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                minimum_salary: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
              }))
            }
            placeholder="Any salary"
            className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <label htmlFor="alert-lang" className="text-sm font-medium text-[#0D201E] dark:text-white block">
              Alert Language
            </label>
            <select
              id="alert-lang"
              value={draft.preferred_language}
              onChange={(e) => setDraft((p) => ({ ...p, preferred_language: e.target.value as LanguageCode }))}
              className="w-full px-2.5 py-2 rounded-lg text-sm bg-white dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="te">తెలుగు</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="alert-freq" className="text-sm font-medium text-[#0D201E] dark:text-white block">
              Frequency
            </label>
            <select
              id="alert-freq"
              value={draft.notification_frequency}
              onChange={(e) =>
                setDraft((p) => ({ ...p, notification_frequency: e.target.value as 'instant' | 'daily' }))
              }
              className="w-full px-2.5 py-2 rounded-lg text-sm bg-white dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white"
            >
              <option value="instant">Instant</option>
              <option value="daily">Daily Summary</option>
            </select>
          </div>
        </div>
      </div>

      {/* Preferred locations & job categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-2">
          <span className="text-sm font-medium text-[#0D201E] dark:text-white block">
            Preferred Work Locations
          </span>
          <div className="flex flex-wrap gap-1.5">
            {LOCATION_LIST.map((loc) => {
              const selected = draft.preferred_locations.includes(loc);
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({ ...p, preferred_locations: toggleItem(p.preferred_locations, loc) }))
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#50C2B8]/20 border-[#50C2B8] text-[#0E6F68] dark:text-[#50C2B8] font-medium'
                      : 'border-slate-200 dark:border-[#2a4d47] text-[#47635E] dark:text-[#A7C5BF]'
                  }`}
                >
                  {selected && <Check className="w-3 h-3" />}
                  {localizeLocation(loc, lang)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-medium text-[#0D201E] dark:text-white block">
            Preferred Job Categories
          </span>
          <div className="flex flex-wrap gap-1.5">
            {OCCUPATIONS.map((occ) => {
              const selected = draft.preferred_job_categories.includes(occ);
              return (
                <button
                  key={occ}
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      preferred_job_categories: toggleItem(p.preferred_job_categories, occ),
                    }))
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#50C2B8]/20 border-[#50C2B8] text-[#0E6F68] dark:text-[#50C2B8] font-medium'
                      : 'border-slate-200 dark:border-[#2a4d47] text-[#47635E] dark:text-[#A7C5BF]'
                  }`}
                >
                  {selected && <Check className="w-3 h-3" />}
                  {localizeOccupation(occ, lang)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
