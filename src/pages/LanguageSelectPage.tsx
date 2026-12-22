import React from 'react';
import { ArrowRight, Check, Volume2 } from 'lucide-react';
import { SPOKEN_INSTRUCTIONS } from '../../shared/i18n.ts';
import type { LanguageCode } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';

export function StepProgress({ activeStep }: { activeStep: 1 | 2 | 3 }) {
  const { t, navigate } = useApp();
  const steps: { num: 1 | 2 | 3; label: string; route: 'language' | 'voice' | 'jobs' }[] = [
    { num: 1, label: t.steps.language, route: 'language' },
    { num: 2, label: t.steps.profile, route: 'voice' },
    { num: 3, label: t.steps.jobs, route: 'jobs' },
  ];

  return (
    <nav aria-label="Onboarding progress" className="flex items-center justify-center gap-3 sm:gap-6 mb-10">
      {steps.map((step, i) => {
        const active = step.num === activeStep;
        const done = step.num < activeStep;
        return (
          <React.Fragment key={step.num}>
            <button
              onClick={() => navigate(step.route)}
              className="flex items-center gap-2 text-sm font-medium cursor-pointer"
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-semibold tabular-nums transition-colors ${
                  active
                    ? 'bg-[#50C2B8] text-[#0D201E]'
                    : done
                      ? 'bg-[#19332F] text-[#50C2B8] border border-[#50C2B8]'
                      : 'bg-slate-200 dark:bg-[#19332F] text-[#47635E] dark:text-[#A7C5BF]'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : step.num}
              </span>
              <span className={active ? 'text-[#0D201E] dark:text-white font-semibold' : 'text-[#47635E] dark:text-[#A7C5BF]'}>
                {step.label}
              </span>
            </button>
            {i < steps.length - 1 && (
              <span className="w-8 sm:w-14 h-px bg-slate-300 dark:bg-[#2a4d47]" aria-hidden="true" />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

const LANGUAGE_CARDS: { code: LanguageCode; nativeName: string; englishName: string; prompt: string }[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    prompt: 'Speak and view jobs in English',
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    prompt: 'हिन्दी में बोलें और नौकरियाँ देखें',
  },
  {
    code: 'te',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    prompt: 'తెలుగులో మాట్లాడి పనులు చూడండి',
  },
];

export function LanguageSelectPage() {
  const { lang, setLang, t, navigate, speak } = useApp();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <StepProgress activeStep={1} />

      <div className="text-center max-w-xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0D201E] dark:text-white">
          {t.languagePage.title}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#47635E] dark:text-[#A7C5BF]">
          {t.languagePage.subtitle}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
        {LANGUAGE_CARDS.map((card) => {
          const selected = lang === card.code;
          return (
            <div
              key={card.code}
              className={`rounded-2xl p-6 flex flex-col justify-between transition-colors border ${
                selected
                  ? 'bg-white dark:bg-[#19332F] border-[#50C2B8]'
                  : 'bg-white/80 dark:bg-[#132926] border-slate-200 dark:border-[#1f3d38] hover:border-[#50C2B8]/60'
              }`}
            >
              <button
                onClick={() => setLang(card.code)}
                className="text-left w-full flex-1 cursor-pointer"
                aria-pressed={selected}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#47635E] dark:text-[#A7C5BF]">
                    {card.englishName}
                  </span>
                  {selected && (
                    <span className="w-6 h-6 rounded-full bg-[#50C2B8] text-[#0D201E] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <p className="mt-5 text-3xl font-bold text-[#0D201E] dark:text-white">
                  {card.nativeName}
                </p>
                <p className="mt-3 text-sm text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">
                  {card.prompt}
                </p>
              </button>

              <button
                type="button"
                onClick={() => void speak(SPOKEN_INSTRUCTIONS[card.code], card.code)}
                className="mt-6 min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#2a4d47] text-sm font-medium text-[#0D201E] dark:text-[#A7C5BF] hover:border-[#50C2B8] hover:text-[#0E6F68] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{t.languagePage.listenBtn}</span>
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-[#47635E] dark:text-[#A7C5BF]">
        {t.languagePage.spokenHint}
      </p>

      <div className="mt-8 flex justify-center">
        <button
          onClick={() => navigate('voice')}
          className="min-h-[52px] inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl text-base font-semibold bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6] transition-colors cursor-pointer"
        >
          <span>{t.languagePage.continueBtn}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
