import React, { useState } from 'react';
import { Briefcase, FileText, Globe, Home, Menu, Mic, Moon, Sun, User, X } from 'lucide-react';
import { useApp, type AppRoute } from '../context/AppContext.tsx';
import type { LanguageCode } from '../../shared/types.ts';
import { NotificationBell } from './NotificationBell.tsx';
import { OfflineIndicator, PWAInstallButton } from './PWAControls.tsx';

export function BrandMark() {
  return (
    <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" aria-hidden="true">
      <rect width="36" height="36" rx="9" fill="#19332F" />
      <rect x="14.5" y="7" width="7" height="12.5" rx="3.5" fill="#50C2B8" />
      <path d="M11 17c0 3.866 3.134 7 7 7s7-3.134 7-7" stroke="#FBBF24" strokeWidth="2.1" fill="none" strokeLinecap="round" />
      <line x1="18" y1="24" x2="18" y2="28.5" stroke="#FBBF24" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { route, navigate, t, lang, setLang, theme, toggleTheme, mode, setMode, user, systemStatus } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const dashboardRoute: AppRoute =
    user?.role === 'employer' ? 'employer' : user?.role === 'admin' ? 'admin' : 'worker';

  const navItems: { route: AppRoute; label: string }[] = [
    { route: 'jobs', label: t.nav.jobs },
    { route: 'voice', label: t.nav.mic },
    { route: 'evaluation', label: t.nav.evaluation },
  ];

  const handleNav = (r: AppRoute) => {
    navigate(r);
    setMenuOpen(false);
  };

  const langChoices: { code: LanguageCode; short: string }[] = [
    { code: 'en', short: 'EN' },
    { code: 'hi', short: 'हि' },
    { code: 'te', short: 'తె' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7F6] dark:bg-[#0D201E] text-[#0D201E] dark:text-white transition-colors">
      {/* Strict 3-zone single-row Top Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/80 dark:border-[#1f3d38] bg-[#F4F7F6]/90 dark:bg-[#0D201E]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0D201E] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark />
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: Concise single-line links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#47635E] dark:text-[#A7C5BF]" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.route}
                onClick={() => handleNav(item.route)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  route === item.route
                    ? 'border-[#50C2B8] text-[#0D201E] dark:text-white'
                    : 'border-transparent hover:text-[#0D201E] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Notification Bell + Primary Action (+ mobile menu trigger) */}
          <div className="flex items-center gap-2 shrink-0">
            {user && <NotificationBell />}
            <button
              onClick={() => handleNav(user ? dashboardRoute : 'auth')}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? t.nav.dashboard : t.nav.login}
            </button>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#0D201E] dark:text-white hover:bg-slate-200/70 dark:hover:bg-[#19332F]"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-16 z-30 bg-white dark:bg-[#19332F] border-b border-slate-200 dark:border-[#2a4d47] px-4 py-5 shadow-xl">
          <div className="flex flex-col gap-1">
            <button onClick={() => handleNav('home')} className="text-left px-3 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#0D201E]">
              {t.nav.home}
            </button>
            <button onClick={() => handleNav('language')} className="text-left px-3 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#0D201E]">
              {t.steps.language}
            </button>
            {navItems.map((item) => (
              <button
                key={item.route}
                onClick={() => handleNav(item.route)}
                className="text-left px-3 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#0D201E]"
              >
                {item.label}
              </button>
            ))}
            {user && (
              <button onClick={() => handleNav('notifications')} className="text-left px-3 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#0D201E]">
                Notifications
              </button>
            )}
            <button onClick={() => handleNav('employer')} className="text-left px-3 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#0D201E]">
              {t.nav.hire}
            </button>
            <button onClick={() => handleNav('admin')} className="text-left px-3 py-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#0D201E]">
              Admin
            </button>
          </div>
        </div>
      )}

      {/* Compact workspace utility strip (language, theme, Demo/Live mode) */}
      <div className="border-b border-slate-200/70 dark:border-[#19332F] bg-white/60 dark:bg-[#0D201E] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 text-[#47635E] dark:text-[#A7C5BF]">
            <span>{mode === 'demo' ? t.common.demoMode : t.common.liveMode}</span>
            <span aria-hidden="true">·</span>
            <span>
              {systemStatus?.storage === 'mongodb-atlas' ? 'MongoDB Atlas' : 'Local Demo Store'}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">
              {systemStatus?.providers.embedding.active === 'multilingual-e5-small'
                ? 'multilingual-e5-small'
                : 'char n-gram TF-IDF'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Mode Switch */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/80 dark:bg-[#19332F]">
              <button
                onClick={() => setMode('demo')}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  mode === 'demo'
                    ? 'bg-white dark:bg-[#0D201E] text-[#0D201E] dark:text-[#50C2B8]'
                    : 'text-[#47635E] dark:text-[#A7C5BF]'
                }`}
              >
                {t.common.demoMode}
              </button>
              <button
                onClick={() => setMode('live')}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  mode === 'live'
                    ? 'bg-white dark:bg-[#0D201E] text-[#0D201E] dark:text-[#FBBF24]'
                    : 'text-[#47635E] dark:text-[#A7C5BF]'
                }`}
              >
                {t.common.liveMode}
              </button>
            </div>

            {/* Language Selector */}
            <div className="flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-[#47635E] dark:text-[#A7C5BF]" aria-hidden="true" />
              {langChoices.map((c) => (
                <button
                  key={c.code}
                  onClick={() => setLang(c.code)}
                  aria-label={`Switch language to ${c.code}`}
                  className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                    lang === c.code
                      ? 'bg-[#50C2B8]/20 text-[#0E6F68] dark:text-[#50C2B8]'
                      : 'text-[#47635E] dark:text-[#A7C5BF] hover:text-[#0D201E] dark:hover:text-white'
                  }`}
                >
                  {c.short}
                </button>
              ))}
            </div>

            {/* Dark/Light Toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="p-1.5 rounded-lg text-[#47635E] dark:text-[#A7C5BF] hover:bg-slate-200/80 dark:hover:bg-[#19332F] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-0">{children}</main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-[#19332F] bg-white dark:bg-[#0A1917] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5 font-bold text-lg text-[#0D201E] dark:text-white">
                <BrandMark />
                <span>{t.brand}</span>
              </div>
              <p className="text-sm text-[#47635E] dark:text-[#A7C5BF] max-w-md leading-relaxed">
                Implementation of &ldquo;Voice-First AI Job Matching for the Informal Sector Using Multilingual Semantic Matching.&rdquo; Supporting English, Hindi, and Telugu speakers across Hyderabad.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <PWAInstallButton />
                <button
                  onClick={() => navigate('language')}
                  className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
                >
                  {t.languagePage.title}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[#0D201E] dark:text-white">Platform</p>
              <div className="flex flex-col items-start gap-2 text-[#47635E] dark:text-[#A7C5BF]">
                <button onClick={() => navigate('voice')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">{t.nav.mic}</button>
                <button onClick={() => navigate('jobs')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">{t.nav.jobs}</button>
                <button onClick={() => navigate('notifications')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">Notifications</button>
                <button onClick={() => navigate('employer')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">{t.nav.hire}</button>
                <button onClick={() => navigate('admin')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">Admin Console</button>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-[#0D201E] dark:text-white">Resources</p>
              <div className="flex flex-col items-start gap-2 text-[#47635E] dark:text-[#A7C5BF]">
                <button onClick={() => navigate('evaluation')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">{t.nav.evaluation}</button>
                <button onClick={() => navigate('auth')} className="hover:text-[#0D201E] dark:hover:text-white cursor-pointer">{t.nav.login}</button>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 dark:border-[#19332F] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#47635E] dark:text-[#A7C5BF]">
            <span>Kaam Saathi · Academic Research Implementation · Seed 42 Synthetic Dataset</span>
            <span>SDG 8: Decent Work · SDG 10: Reduced Inequalities</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (Home | Jobs | Microphone | Applications | Profile) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#0D201E]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#1f3d38] grid grid-cols-5 items-center"
      >
        {[
          { route: 'home' as AppRoute, label: t.nav.home, icon: Home },
          { route: 'jobs' as AppRoute, label: t.nav.jobs, icon: Briefcase },
          { route: 'voice' as AppRoute, label: t.nav.mic, icon: Mic, primary: true },
          { route: 'worker' as AppRoute, label: t.nav.applications, icon: FileText },
          { route: user ? dashboardRoute : ('auth' as AppRoute), label: t.nav.profile, icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = route === item.route;
          return (
            <button
              key={item.label}
              onClick={() => navigate(item.route)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                item.primary
                  ? 'text-[#0D201E]'
                  : active
                    ? 'text-[#0E6F68] dark:text-[#50C2B8]'
                    : 'text-[#47635E] dark:text-[#A7C5BF]'
              }`}
            >
              {item.primary ? (
                <span className="w-10 h-10 -mt-3 rounded-full bg-[#50C2B8] flex items-center justify-center shadow-md border-2 border-[#F4F7F6] dark:border-[#0D201E]">
                  <Icon className="w-5 h-5 text-[#0D201E]" />
                </span>
              ) : (
                <Icon className="w-5 h-5" />
              )}
              <span className={item.primary ? 'text-[#0E6F68] dark:text-[#50C2B8] font-semibold' : ''}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}
