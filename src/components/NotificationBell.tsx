import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, MapPin, Sparkles } from 'lucide-react';
import { formatRelativeTimestamp, NOTIFICATION_UI_LABELS } from '../../shared/notifications.ts';
import { useApp } from '../context/AppContext.tsx';

export function NotificationBell() {
  const {
    user,
    lang,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    markNotificationClicked,
    openJobDetails,
    navigate,
  } = useApp();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const labels = NOTIFICATION_UI_LABELS[lang];

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  const preview = notifications.slice(0, 6);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`${labels.title}${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#0D201E] dark:text-white hover:bg-slate-200/70 dark:hover:bg-[#19332F] transition-colors cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FBBF24] text-[#0D201E] text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={labels.title}
          className="absolute right-0 mt-2 w-[min(92vw,380px)] rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#2a4d47] shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#2a4d47] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0D201E] dark:text-white">{labels.title}</h3>
              {unreadCount > 0 && (
                <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">
                  {unreadCount} unread
                </p>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {labels.markAllRead}
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#24443e]">
            {preview.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-[#47635E] dark:text-[#A7C5BF]">
                {labels.noNotificationsYet}
              </div>
            ) : (
              preview.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    void markNotificationClicked(item.id);
                    if (item.job_id) {
                      openJobDetails(item.job_id);
                    } else {
                      navigate('notifications');
                    }
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-[#0D201E]/60 ${
                    !item.read ? 'bg-[#50C2B8]/8 dark:bg-[#50C2B8]/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0D201E] dark:text-white leading-snug flex items-center gap-1.5">
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-[#FBBF24] shrink-0" aria-hidden="true" />
                      )}
                      <span>{item.title}</span>
                    </p>
                    <span className="text-[10px] text-[#47635E] dark:text-[#A7C5BF] whitespace-nowrap shrink-0">
                      {formatRelativeTimestamp(item.createdAt, lang)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#47635E] dark:text-[#A7C5BF] line-clamp-2 leading-relaxed">
                    {item.message}
                  </p>
                  {(item.match_score != null || item.distance_km != null) && (
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] font-medium">
                      {item.match_score != null && (
                        <span className="inline-flex items-center gap-1 text-[#0E6F68] dark:text-[#50C2B8]">
                          <Sparkles className="w-3 h-3" />
                          {item.match_score}% match
                        </span>
                      )}
                      {item.distance_km != null && (
                        <span className="inline-flex items-center gap-1 text-[#47635E] dark:text-[#A7C5BF]">
                          <MapPin className="w-3 h-3" />
                          {item.distance_km} km
                        </span>
                      )}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200 dark:border-[#2a4d47] bg-slate-50/70 dark:bg-[#0D201E]/60">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('notifications');
              }}
              className="w-full text-center text-xs font-semibold text-[#0E6F68] dark:text-[#50C2B8] hover:underline py-1 cursor-pointer"
            >
              {labels.viewAll}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
