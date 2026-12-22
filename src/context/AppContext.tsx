import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TRANSLATIONS, type TranslationDict } from '../../shared/i18n.ts';
import type {
  ApplicationRecord,
  LanguageCode,
  NotificationPreferencesRecord,
  NotificationRecord,
  SafeUser,
  SystemStatus,
  WorkerProfile,
} from '../../shared/types.ts';
import { apiFetch, getApiMode, getApiToken, setApiMode, setApiToken, type ApiMode } from '../lib/api.ts';
import { speakMultilingual, stopSpeaking } from '../lib/audio.ts';

export type AppRoute =
  | 'home'
  | 'language'
  | 'voice'
  | 'jobs'
  | 'notifications'
  | 'auth'
  | 'worker'
  | 'employer'
  | 'admin'
  | 'evaluation';

export interface ToastItem {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'error';
}

interface AppContextValue {
  route: AppRoute;
  navigate: (next: AppRoute) => void;
  lang: LanguageCode;
  setLang: (code: LanguageCode) => void;
  t: TranslationDict;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  mode: ApiMode;
  setMode: (mode: ApiMode) => void;
  systemStatus: SystemStatus | null;
  refreshStatus: () => Promise<void>;
  user: SafeUser | null;
  workerProfile: WorkerProfile | null;
  setWorkerProfile: React.Dispatch<React.SetStateAction<WorkerProfile | null>>;
  savedJobIds: string[];
  toggleSaveJob: (jobId: string) => Promise<void>;
  applications: ApplicationRecord[];
  refreshWorkerData: () => Promise<void>;
  notifications: NotificationRecord[];
  unreadCount: number;
  vapidConfigured: boolean;
  notificationPrefs: NotificationPreferencesRecord | null;
  refreshNotificationPrefs: () => Promise<void>;
  updateNotificationPrefs: (next: NotificationPreferencesRecord) => Promise<NotificationPreferencesRecord>;
  refreshNotifications: () => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markNotificationClicked: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  pendingJobId: string | null;
  clearPendingJobId: () => void;
  openJobDetails: (jobId: string) => void;
  loginSuccess: (token: string, user: SafeUser) => Promise<void>;
  logout: () => void;
  toast: (message: string, kind?: 'info' | 'success' | 'error') => void;
  speak: (text: string, overrideLang?: LanguageCode) => Promise<void>;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (cat: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const VALID_ROUTES: AppRoute[] = [
  'home', 'language', 'voice', 'jobs', 'notifications', 'auth', 'worker', 'employer', 'admin', 'evaluation',
];

function parseHashLocation(): { route: AppRoute; jobId: string | null } {
  if (typeof window === 'undefined') return { route: 'home', jobId: null };
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const [pathPart, queryPart] = raw.split('?');
  const routeName = (pathPart || '').toLowerCase() as AppRoute;
  const route: AppRoute = VALID_ROUTES.includes(routeName) ? routeName : 'home';
  const params = new URLSearchParams(queryPart || '');
  const jobId = params.get('jobId');
  return { route, jobId: jobId && jobId.length > 0 ? jobId : null };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(() => parseHashLocation().route);
  const [pendingJobId, setPendingJobId] = useState<string | null>(() => parseHashLocation().jobId);
  const [lang, setLangState] = useState<LanguageCode>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ks_lang') : null;
    return saved === 'hi' || saved === 'te' || saved === 'en' ? saved : 'en';
  });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('ks_theme') : null;
    return saved === 'light' ? 'light' : 'dark';
  });
  const [mode, setModeState] = useState<ApiMode>('demo');
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [workerProfile, setWorkerProfile] = useState<WorkerProfile | null>(null);
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [vapidConfigured, setVapidConfigured] = useState<boolean>(false);
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferencesRecord | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const prefsRef = useRef<NotificationPreferencesRecord | null>(null);
  const langRef = useRef<LanguageCode>(lang);
  const ttsConfiguredRef = useRef<boolean>(false);

  useEffect(() => {
    prefsRef.current = notificationPrefs;
  }, [notificationPrefs]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    ttsConfiguredRef.current = Boolean(systemStatus?.providers.tts.configured.gemini);
  }, [systemStatus]);

  const toast = useCallback((message: string, kind: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    stopSpeaking();
    setRoute(next);
    if (typeof window !== 'undefined') {
      window.location.hash = next === 'home' ? '' : `#/${next}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const openJobDetails = useCallback((jobId: string) => {
    stopSpeaking();
    setPendingJobId(jobId);
    setRoute('jobs');
    if (typeof window !== 'undefined') {
      window.location.hash = `#/jobs?jobId=${encodeURIComponent(jobId)}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const clearPendingJobId = useCallback(() => {
    setPendingJobId(null);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashLocation();
      setRoute(parsed.route);
      if (parsed.jobId) setPendingJobId(parsed.jobId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('ks_theme', theme);
  }, [theme]);

  const setLang = useCallback((code: LanguageCode) => {
    setLangState(code);
    window.localStorage.setItem('ks_lang', code);
    document.documentElement.lang = code;
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const status = await apiFetch<SystemStatus>('/api/status');
      setSystemStatus(status);
      if (!status.demoModeAllowed && mode === 'demo') {
        setModeState('live');
        setApiMode('live');
      }
    } catch {
      // Keep UI functional offline
    }
  }, [mode]);

  const setMode = useCallback(
    (next: ApiMode) => {
      setModeState(next);
      setApiMode(next);
      toast(
        next === 'live'
          ? 'Switched to Live Mode. Configured server AI and database providers will be used.'
          : 'Switched to Demo Mode. Synthetic records and vocabulary matching are active.',
        'info',
      );
      void apiFetch<SystemStatus>('/api/status').then(setSystemStatus).catch(() => {});
    },
    [toast],
  );

  useEffect(() => {
    setApiMode(mode);
    void refreshStatus();
  }, [mode, refreshStatus]);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await apiFetch<{
        notifications: NotificationRecord[];
        unreadCount: number;
        vapidConfigured: boolean;
      }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadCount(typeof res.unreadCount === 'number' ? res.unreadCount : res.notifications.filter((n) => !n.read).length);
      setVapidConfigured(Boolean(res.vapidConfigured));
    } catch {
      // ignore transient
    }
  }, [user]);

  const refreshNotificationPrefs = useCallback(async () => {
    if (!user || user.role !== 'worker') {
      setNotificationPrefs(null);
      return;
    }
    try {
      const res = await apiFetch<{
        preferences: NotificationPreferencesRecord;
        vapidConfigured: boolean;
      }>('/api/worker/notification-preferences');
      setNotificationPrefs(res.preferences);
      setVapidConfigured(Boolean(res.vapidConfigured));
    } catch {
      // ignore transient
    }
  }, [user]);

  const updateNotificationPrefs = useCallback(async (next: NotificationPreferencesRecord) => {
    const res = await apiFetch<{
      preferences: NotificationPreferencesRecord;
      vapidConfigured: boolean;
    }>('/api/worker/notification-preferences', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    setNotificationPrefs(res.preferences);
    setVapidConfigured(Boolean(res.vapidConfigured));
    return res.preferences;
  }, []);

  const refreshWorkerData = useCallback(async () => {
    if (!user || user.role !== 'worker') return;
    try {
      const [profRes, savedRes, appsRes] = await Promise.all([
        apiFetch<{ profile: WorkerProfile | null }>('/api/worker/profile'),
        apiFetch<{ jobIds: string[] }>('/api/worker/saved-jobs'),
        apiFetch<{ applications: ApplicationRecord[] }>('/api/worker/applications'),
      ]);
      if (profRes.profile) setWorkerProfile(profRes.profile);
      setSavedJobIds(savedRes.jobIds);
      setApplications(appsRes.applications);
    } catch {
      // ignore transient
    }
  }, [user]);

  useEffect(() => {
    if (user?.role === 'worker') {
      void refreshWorkerData();
      void refreshNotifications();
      void refreshNotificationPrefs();
    } else if (user) {
      void refreshNotifications();
      setNotificationPrefs(null);
    } else {
      setSavedJobIds((prev) => (prev.length === 0 ? prev : []));
      setApplications((prev) => (prev.length === 0 ? prev : []));
      setNotifications((prev) => (prev.length === 0 ? prev : []));
      setUnreadCount(0);
      setNotificationPrefs(null);
    }
  }, [user, refreshWorkerData, refreshNotifications, refreshNotificationPrefs]);

  // Real-time authenticated SSE notification stream via fetch + ReadableStream
  useEffect(() => {
    if (!user) return;
    const token = getApiToken();
    if (!token) return;

    let cancelled = false;
    let reconnectTimer: number | undefined;
    let attempt = 0;
    let activeController: AbortController | null = null;

    const connect = async () => {
      if (cancelled) return;
      const controller = new AbortController();
      activeController = controller;
      try {
        const res = await fetch('/api/notifications/stream', {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-kaam-mode': getApiMode(),
          },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`Stream status ${res.status}`);
        }
        attempt = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            if (!frame || frame.startsWith(':')) continue;
            let eventName = 'message';
            let dataLine = '';
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
            }
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine) as {
                unreadCount?: number;
                vapidConfigured?: boolean;
                notification?: NotificationRecord;
              };
              if (typeof payload.unreadCount === 'number') {
                setUnreadCount(payload.unreadCount);
              }
              if (typeof payload.vapidConfigured === 'boolean') {
                setVapidConfigured(payload.vapidConfigured);
              }
              if (eventName === 'notification' && payload.notification) {
                const incoming = payload.notification;
                let isNew = false;
                setNotifications((prev) => {
                  if (prev.some((n) => n.id === incoming.id)) {
                    return prev.map((n) => (n.id === incoming.id ? incoming : n));
                  }
                  isNew = true;
                  return [incoming, ...prev];
                });
                if (isNew) {
                  toast(`${incoming.title}: ${incoming.message}`, 'info');
                  const prefs = prefsRef.current;
                  if (
                    prefs?.audio_enabled &&
                    prefs.notification_frequency === 'instant' &&
                    incoming.type === 'job'
                  ) {
                    void speakMultilingual(
                      `${incoming.title}. ${incoming.message}`,
                      incoming.language || langRef.current,
                      ttsConfiguredRef.current,
                    );
                  }
                  if (
                    typeof document !== 'undefined' &&
                    document.hidden &&
                    'Notification' in window &&
                    Notification.permission === 'granted'
                  ) {
                    try {
                      new Notification(incoming.title, {
                        body: incoming.message,
                        icon: '/pwa-192x192.png',
                      });
                    } catch {
                      // Ignore in restricted iframe contexts
                    }
                  }
                }
              }
            } catch {
              // Ignore malformed SSE payload
            }
          }
        }
      } catch {
        // Reconnect with exponential backoff unless aborted/unmounted
      }
      if (!cancelled) {
        const delay = Math.min(30_000, 1500 * Math.pow(2, Math.min(attempt, 4)));
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          void connect();
        }, delay);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      activeController?.abort();
    };
  }, [user, toast]);

  const loginSuccess = useCallback(
    async (token: string, nextUser: SafeUser) => {
      setApiToken(token);
      setUser(nextUser);
      setLang(nextUser.preferredLanguage);
      if (nextUser.role === 'worker') {
        try {
          const prof = await apiFetch<{ profile: WorkerProfile | null }>('/api/worker/profile');
          if (prof.profile) setWorkerProfile(prof.profile);
        } catch {
          // ignore
        }
        navigate('worker');
      } else if (nextUser.role === 'employer') {
        navigate('employer');
      } else {
        navigate('admin');
      }
      toast(`Signed in as ${nextUser.name}.`, 'success');
    },
    [navigate, setLang, toast],
  );

  const logout = useCallback(() => {
    setApiToken(null);
    setUser(null);
    setSavedJobIds([]);
    setApplications([]);
    setNotifications([]);
    setUnreadCount(0);
    setNotificationPrefs(null);
    navigate('home');
    toast('Signed out successfully.', 'info');
  }, [navigate, toast]);

  const toggleSaveJob = useCallback(
    async (jobId: string) => {
      if (!user || user.role !== 'worker') {
        setSavedJobIds((prev) =>
          prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId],
        );
        toast('Sign in as a worker to permanently save jobs.', 'info');
        return;
      }
      try {
        const res = await apiFetch<{ jobId: string; saved: boolean }>(`/api/worker/saved-jobs/${jobId}`, {
          method: 'POST',
        });
        setSavedJobIds((prev) =>
          res.saved ? Array.from(new Set([...prev, jobId])) : prev.filter((id) => id !== jobId),
        );
        toast(res.saved ? 'Job saved to your list.' : 'Removed from saved jobs.', 'success');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to update saved job.', 'error');
      }
    },
    [user, toast],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true, read_at: n.read_at ?? now })));
    setUnreadCount(0);
  }, [user]);

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        const res = await apiFetch<{ notification: NotificationRecord; unreadCount: number }>(
          `/api/notifications/${encodeURIComponent(id)}/read`,
          { method: 'PATCH' },
        );
        setNotifications((prev) => prev.map((n) => (n.id === id ? res.notification : n)));
        setUnreadCount(res.unreadCount);
      } catch {
        // ignore transient
      }
    },
    [user],
  );

  const markNotificationClicked = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        const res = await apiFetch<{ notification: NotificationRecord; unreadCount: number }>(
          `/api/notifications/${encodeURIComponent(id)}/click`,
          { method: 'POST' },
        );
        setNotifications((prev) => prev.map((n) => (n.id === id ? res.notification : n)));
        setUnreadCount(res.unreadCount);
      } catch {
        // ignore transient
      }
    },
    [user],
  );

  const deleteNotification = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        const res = await apiFetch<{ deleted: boolean; unreadCount: number }>(
          `/api/notifications/${encodeURIComponent(id)}`,
          { method: 'DELETE' },
        );
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        setUnreadCount(res.unreadCount);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to delete notification.', 'error');
      }
    },
    [user, toast],
  );

  const clearReadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ removed: number; unreadCount: number }>('/api/notifications/clear-read', {
        method: 'DELETE',
      });
      setNotifications((prev) => prev.filter((n) => !n.read));
      setUnreadCount(res.unreadCount);
      if (res.removed > 0) {
        toast(`Cleared ${res.removed} read notification${res.removed === 1 ? '' : 's'}.`, 'success');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to clear notifications.', 'error');
    }
  }, [user, toast]);

  const speak = useCallback(
    async (text: string, overrideLang?: LanguageCode) => {
      const targetLang = overrideLang ?? lang;
      const useServer = Boolean(systemStatus?.providers.tts.configured.gemini);
      const used = await speakMultilingual(text, targetLang, useServer);
      if (used === 'unavailable') {
        toast('Audio speech output is not supported on this browser.', 'error');
      }
    },
    [lang, systemStatus, toast],
  );

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        theme,
        toggleTheme,
        mode,
        setMode,
        systemStatus,
        refreshStatus,
        user,
        workerProfile,
        setWorkerProfile,
        savedJobIds,
        toggleSaveJob,
        applications,
        refreshWorkerData,
        notifications,
        unreadCount,
        vapidConfigured,
        notificationPrefs,
        refreshNotificationPrefs,
        updateNotificationPrefs,
        refreshNotifications,
        markAllNotificationsRead,
        markNotificationRead,
        markNotificationClicked,
        deleteNotification,
        clearReadNotifications,
        pendingJobId,
        clearPendingJobId,
        openJobDetails,
        loginSuccess,
        logout,
        toast,
        speak,
        selectedCategoryFilter,
        setSelectedCategoryFilter,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div
        className="fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl text-sm font-medium border shadow-lg transition-transform ${
              item.kind === 'error'
                ? 'bg-red-950/95 border-red-700 text-red-100'
                : item.kind === 'success'
                  ? 'bg-[#19332F] border-[#50C2B8]/60 text-white'
                  : 'bg-white dark:bg-[#19332F] border-slate-200 dark:border-[#2a4d47] text-[#0D201E] dark:text-white'
            }`}
          >
            {item.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
