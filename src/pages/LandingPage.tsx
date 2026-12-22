import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Mic, Users } from 'lucide-react';
import { OCCUPATIONS } from '../../shared/math.ts';
import { useApp } from '../context/AppContext.tsx';

const HERO_IMG = '/src/assets/images/hero_voice_worker_1797920051230.jpg';
const VOICE_MATCH_IMG = '/src/assets/images/voice_match_visual_1797920052287.jpg';
const EMPLOYER_IMG = '/src/assets/images/employer_hiring_site_1797920054478.jpg';
const HYDERABAD_IMG = '/src/assets/images/hyderabad_urban_jobs_1797920053805.jpg';

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Choose your language',
    desc: 'Select English, हिन्दी, or తెలుగు so every button and spoken reading feels natural.',
  },
  {
    num: '02',
    title: 'Speak about your skills',
    desc: 'Describe your work, years of experience, area, and expected monthly salary in your own words.',
  },
  {
    num: '03',
    title: 'Generate your worker profile',
    desc: 'AI converts speech into an editable structured profile with zero resume formatting needed.',
  },
  {
    num: '04',
    title: 'Receive personalized job recommendations',
    desc: 'Multilingual matching and hybrid weighted ranking surface your top-5 relevant roles with explanations.',
  },
  {
    num: '05',
    title: 'Apply for suitable jobs',
    desc: 'Listen to job details aloud, save listings, apply in one tap, and track employer responses.',
  },
];

export function LandingPage() {
  const { navigate, t, setSelectedCategoryFilter, toast } = useApp();
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  const handleCategoryClick = (occ: string) => {
    setSelectedCategoryFilter(occ);
    navigate('jobs');
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.includes('@') || contactForm.message.trim().length < 5) {
      toast('Please fill in your name, a valid email, and a short message.', 'error');
      return;
    }
    setContactSent(true);
    toast('Inquiry noted locally for this academic demonstration.', 'success');
  };

  return (
    <div className="bg-[#F4F7F6] dark:bg-[#0D201E]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-[#0E6F68] dark:text-[#50C2B8]">
              {t.hero.eyebrow}
            </p>
            <h1 className="text-[clamp(2.4rem,4.4vw,3.9rem)] font-bold leading-[1.08] tracking-tight text-balance text-[#0D201E] dark:text-white">
              {t.hero.title}
            </h1>
            <p className="text-base sm:text-lg text-[#47635E] dark:text-[#A7C5BF] max-w-xl leading-relaxed">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => navigate('language')}
                className="min-h-[48px] inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6] transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>{t.hero.ctaWorker}</span>
              </button>
              <button
                onClick={() => navigate('employer')}
                className="min-h-[48px] inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold bg-white dark:bg-[#19332F] text-[#0D201E] dark:text-white border border-slate-300 dark:border-[#2a4d47] hover:border-[#50C2B8] transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>{t.hero.ctaEmployer}</span>
              </button>
            </div>

            <div className="pt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#47635E] dark:text-[#A7C5BF]">
              <span>English · हिन्दी · తెలుగు</span>
              <span aria-hidden="true">/</span>
              <span>No resume required</span>
              <span aria-hidden="true">/</span>
              <button
                onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-1 font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
              >
                <span>{t.hero.secondaryLink}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[320px] rounded-2xl overflow-hidden bg-[#19332F] border border-slate-200 dark:border-[#1f3d38]">
              <img
                src={HERO_IMG}
                alt="Skilled electrician in Hyderabad speaking naturally into a smartphone to find jobs"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D201E]/85 via-[#0D201E]/25 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#FBBF24]">Multilingual Voice Input</p>
                  <p className="text-sm font-semibold text-white mt-0.5">
                    “मुझे बिजली का काम आता है। तीन साल का अनुभव।”
                  </p>
                </div>
                <button
                  onClick={() => navigate('voice')}
                  className="min-w-[48px] min-h-[48px] rounded-full bg-[#50C2B8] text-[#0D201E] flex items-center justify-center shrink-0 hover:bg-[#3eb0a6] transition-colors cursor-pointer"
                  aria-label="Open voice microphone studio"
                >
                  <Mic className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Job Categories */}
      <section className="border-t border-slate-200 dark:border-[#19332F] bg-white dark:bg-[#0B1C1A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0D201E] dark:text-white">
                Popular Job Categories
              </h2>
              <p className="mt-2 text-sm text-[#47635E] dark:text-[#A7C5BF]">
                12 informal-sector trades mapped across English, Hindi, and Telugu vocabularies.
              </p>
            </div>
            <button
              onClick={() => handleCategoryClick('All')}
              className="text-sm font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse all synthetic listings
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {OCCUPATIONS.map((occ, idx) => (
              <button
                key={occ}
                onClick={() => handleCategoryClick(occ)}
                className="group text-left p-5 rounded-xl bg-[#F4F7F6] dark:bg-[#19332F]/70 border border-slate-200 dark:border-[#21413b] hover:border-[#50C2B8] transition-colors cursor-pointer"
              >
                <span className="text-xs font-mono tabular-nums text-[#47635E] dark:text-[#A7C5BF]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <p className="mt-2 text-base font-semibold text-[#0D201E] dark:text-white group-hover:text-[#0E6F68] dark:group-hover:text-[#50C2B8] transition-colors">
                  {occ}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works + Voice Matching Visual */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-square rounded-2xl overflow-hidden bg-[#0D201E] border border-slate-200 dark:border-[#1f3d38]">
              <img
                src={VOICE_MATCH_IMG}
                alt="Illustration of voice soundwaves connecting a microphone to job skills and matching"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0D201E] dark:text-white">
                How It Works
              </h2>
              <p className="mt-2 text-sm text-[#47635E] dark:text-[#A7C5BF]">
                Designed for first-time smartphone users with clear audio prompts and minimal typing.
              </p>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-[#1f3d38]">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div key={step.num} className="py-4 flex items-start gap-5">
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#FBBF24] shrink-0 pt-0.5">
                    {step.num}.
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-[#0D201E] dark:text-white">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* About the Research & SDG Alignment */}
      <section className="border-y border-slate-200 dark:border-[#19332F] bg-white dark:bg-[#0B1C1A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
              <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
                Research Implementation
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance text-[#0D201E] dark:text-white">
                Voice-First AI Job Matching for the Informal Sector Using Multilingual Semantic Matching
              </h2>
              <p className="text-sm sm:text-base text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">
                This platform implements the research workflow end to end: multilingual speech-to-text, schema-validated structured worker profile extraction, normalized semantic similarity, and hybrid weighted ranking combining semantic similarity (α = 0.40), experience compatibility (β = 0.20), geographical distance (γ = 0.00 reported configuration), and wage compatibility (δ = 0.40).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-3">
                <div className="p-5 rounded-xl bg-[#F4F7F6] dark:bg-[#19332F]/70 border border-slate-200 dark:border-[#21413b]">
                  <p className="text-xs font-mono font-semibold text-[#0E6F68] dark:text-[#50C2B8]">SDG 8</p>
                  <h3 className="mt-1 text-base font-semibold text-[#0D201E] dark:text-white">
                    Decent Work and Economic Growth
                  </h3>
                  <p className="mt-1.5 text-sm text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">
                    Connects skilled informal workers directly with transparent wage offers and local employer vacancies.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-[#F4F7F6] dark:bg-[#19332F]/70 border border-slate-200 dark:border-[#21413b]">
                  <p className="text-xs font-mono font-semibold text-[#B45309] dark:text-[#FBBF24]">SDG 10</p>
                  <h3 className="mt-1 text-base font-semibold text-[#0D201E] dark:text-white">
                    Reduced Inequalities
                  </h3>
                  <p className="mt-1.5 text-sm text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">
                    Removes English-literacy and resume barriers by accepting spoken Hindi, Telugu, and English inputs without ranking on sensitive attributes.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden bg-[#19332F] border border-slate-200 dark:border-[#1f3d38]">
                <img
                  src={EMPLOYER_IMG}
                  alt="Workshop manager and skilled carpenter reviewing job listings together"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Transparent Hyderabad benchmark strip */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1f3d38]">
            <img
              src={HYDERABAD_IMG}
              alt="Twilight skyline of Madhapur and Hitech City in Hyderabad"
              referrerPolicy="no-referrer"
              className="w-full h-56 sm:h-64 object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D201E]/95 via-[#0D201E]/80 to-[#0D201E]/55" />
            <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-center gap-4">
              <p className="text-xs font-medium text-[#FBBF24]">
                Reported Synthetic Research Benchmark (Seed 42 — Character n-gram Hybrid)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl">
                <div>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">0.601</p>
                  <p className="text-xs text-[#A7C5BF]">NDCG@5 (Proposed Hybrid)</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">0.772</p>
                  <p className="text-xs text-[#A7C5BF]">MRR</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">12.6 ms</p>
                  <p className="text-xs text-[#A7C5BF]">Median Matching Latency</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">300 / 300</p>
                  <p className="text-xs text-[#A7C5BF]">Synthetic Workers / Jobs</p>
                </div>
              </div>
              <p className="text-xs text-[#A7C5BF] max-w-2xl">
                No fabricated live testimonials or platform usage counts are shown. Figures above come directly from the reported synthetic evaluation benchmark.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-[#0D201E] dark:text-white">Contact & Academic Inquiry</h2>
          <p className="mt-2 text-sm text-[#47635E] dark:text-[#A7C5BF]">
            Reach out regarding the Kaam Saathi implementation, evaluation datasets, or research documentation.
          </p>

          {contactSent ? (
            <div className="mt-6 p-5 rounded-xl bg-white dark:bg-[#19332F] border border-[#50C2B8]/50 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#50C2B8] shrink-0 mt-0.5" />
              <div className="text-sm text-[#0D201E] dark:text-white">
                <p className="font-semibold">Message recorded for this demo session.</p>
                <p className="text-[#47635E] dark:text-[#A7C5BF] mt-1">
                  Thank you, {contactForm.name}. In production deployments this form routes to your mail service.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="text-[#47635E] dark:text-[#A7C5BF]">Full name</span>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#19332F] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-[#47635E] dark:text-[#A7C5BF]">Email address</span>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#19332F] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white text-sm"
                  />
                </label>
              </div>
              <label className="block text-sm">
                <span className="text-[#47635E] dark:text-[#A7C5BF]">Message</span>
                <textarea
                  rows={3}
                  required
                  value={contactForm.message}
                  onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                  className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#19332F] border border-slate-300 dark:border-[#2a4d47] text-[#0D201E] dark:text-white text-sm"
                />
              </label>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6] transition-colors cursor-pointer"
              >
                Send Message
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
