import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Flag,
  HelpCircle,
  MapPin,
  Mic,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { HYDERABAD_LOCATIONS, OCCUPATIONS } from '../../shared/math.ts';
import { buildGoogleMapsUrl } from '../../shared/notifications.ts';
import type { JobPosting, RankedJob } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { StepProgress } from './LanguageSelectPage.tsx';

const DEFAULT_SAMPLE_PROFILE = {
  occupation: 'Driver',
  skills: ['Driving', 'Navigation'],
  experience_years: 3,
  location: 'Madhapur',
  wage_expectation: 20000,
  transcript: 'I am a driver with 3 years of experience living in Madhapur expecting 20000 rupees per month.',
};

export function JobsPage() {
  const {
    t,
    lang,
    user,
    workerProfile,
    savedJobIds,
    toggleSaveJob,
    applications,
    refreshWorkerData,
    navigate,
    toast,
    speak,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    pendingJobId,
    clearPendingJobId,
  } = useApp();

  const [viewMode, setViewMode] = useState<'recommended' | 'all'>('recommended');
  const [ranked, setRanked] = useState<RankedJob[]>([]);
  const [allJobs, setAllJobs] = useState<JobPosting[]>([]);
  const [engineLabel, setEngineLabel] = useState('Character n-gram TF-IDF Fallback');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const [jobTypeFilter, setJobTypeFilter] = useState('All');
  const [minSalary, setMinSalary] = useState(0);
  const [minMatch, setMinMatch] = useState(0);
  const [activeWhyJob, setActiveWhyJob] = useState<RankedJob | null>(null);
  const [detailJob, setDetailJob] = useState<JobPosting | RankedJob | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const activeProfile = workerProfile ?? DEFAULT_SAMPLE_PROFILE;
  const activeSkillsKey = activeProfile.skills.join('\0');

  const fetchRecommendations = useCallback(async () => {
    setLoading(true);
    try {
      const skillsList = activeSkillsKey ? activeSkillsKey.split('\0') : [];
      const res = await apiFetch<{
        engineLabel: string;
        latencyMs: number;
        recommendations: RankedJob[];
      }>('/api/recommendations', {
        method: 'POST',
        body: JSON.stringify({
          profile: {
            occupation: activeProfile.occupation,
            skills: skillsList,
            experience_years: activeProfile.experience_years,
            location: activeProfile.location,
            wage_expectation: activeProfile.wage_expectation,
            transcript: activeProfile.transcript,
          },
          topK: viewMode === 'recommended' ? 5 : 40,
          filters: {
            occupation: selectedCategoryFilter,
            location: locationFilter,
            jobType: jobTypeFilter,
            minSalary: minSalary || undefined,
            minMatch: minMatch || undefined,
            search: search || undefined,
          },
        }),
      });
      setRanked(res.recommendations);
      setEngineLabel(res.engineLabel);
      setLatencyMs(res.latencyMs);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to compute job recommendations.', 'error');
    } finally {
      setLoading(false);
    }
  }, [
    activeProfile.occupation,
    activeSkillsKey,
    activeProfile.experience_years,
    activeProfile.location,
    activeProfile.wage_expectation,
    activeProfile.transcript,
    viewMode,
    selectedCategoryFilter,
    locationFilter,
    jobTypeFilter,
    minSalary,
    minMatch,
    search,
    toast,
  ]);

  const fetchAllJobs = useCallback(async () => {
    const params = new URLSearchParams({ limit: '60' });
    if (selectedCategoryFilter !== 'All') params.set('occupation', selectedCategoryFilter);
    if (locationFilter !== 'All') params.set('location', locationFilter);
    if (jobTypeFilter !== 'All') params.set('jobType', jobTypeFilter);
    if (minSalary > 0) params.set('minSalary', String(minSalary));
    if (search.trim()) params.set('search', search.trim());
    try {
      const res = await apiFetch<{ jobs: JobPosting[] }>(`/api/jobs?${params.toString()}`);
      setAllJobs(res.jobs);
    } catch {
      // handled gracefully
    }
  }, [selectedCategoryFilter, locationFilter, jobTypeFilter, minSalary, search]);

  useEffect(() => {
    void fetchRecommendations();
    if (viewMode === 'all') void fetchAllJobs();
  }, [fetchRecommendations, fetchAllJobs, viewMode]);

  useEffect(() => {
    if (!pendingJobId) return;
    let active = true;
    void apiFetch<{ job: JobPosting }>(`/api/jobs/${encodeURIComponent(pendingJobId)}`)
      .then((res) => {
        if (active && res.job) {
          setDetailJob(res.job);
        }
      })
      .catch(() => {
        toast('The referenced job posting is no longer available.', 'info');
      })
      .finally(() => {
        if (active) clearPendingJobId();
      });
    return () => {
      active = false;
    };
  }, [pendingJobId, clearPendingJobId, toast]);

  const appliedJobIds = new Set(applications.map((a) => a.jobId));

  const handleApply = async (job: JobPosting | RankedJob) => {
    if (!user || user.role !== 'worker') {
      toast('Please sign in with a worker account to apply for jobs.', 'info');
      navigate('auth');
      return;
    }
    if (appliedJobIds.has(job.id)) {
      toast('You have already applied to this job.', 'info');
      return;
    }
    setApplyingId(job.id);
    try {
      await apiFetch('/api/worker/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: job.id,
          matchPercentage: 'score' in job ? job.score.matchPercentage : 0,
        }),
      });
      await refreshWorkerData();
      toast(`Applied to ${job.title}.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit application.', 'error');
    } finally {
      setApplyingId(null);
    }
  };

  const handleReport = async (jobId: string) => {
    try {
      await apiFetch(`/api/jobs/${jobId}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Flagged by user for admin review' }),
      });
      toast('Listing flagged for administrator review.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to flag listing.', 'error');
    }
  };

  const readJobAloud = (job: JobPosting | RankedJob) => {
    const scoreText = 'score' in job ? `Match score ${job.score.matchPercentage} percent.` : '';
    void speak(
      `${job.title} at ${job.employerName}. Location ${job.location}. Salary ${job.offeredWage} rupees per month. ${job.description} ${scoreText}`,
      lang,
    );
  };

  const displayList: (RankedJob | JobPosting)[] =
    viewMode === 'recommended' ? ranked : ranked.length > 0 ? ranked : allJobs;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <StepProgress activeStep={3} />

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0D201E] dark:text-white">
            {t.jobs.title}
          </h1>
          <p className="mt-2 text-sm text-[#47635E] dark:text-[#A7C5BF] max-w-2xl">
            {t.jobs.subtitle}
          </p>
          <p className="mt-1.5 text-xs text-[#47635E] dark:text-[#A7C5BF]">
            Engine: <span className="font-medium text-[#0E6F68] dark:text-[#50C2B8]">{engineLabel}</span>
            {latencyMs !== null && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{latencyMs} ms matching</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-[#19332F]">
            <button
              onClick={() => setViewMode('recommended')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                viewMode === 'recommended'
                  ? 'bg-white dark:bg-[#0D201E] text-[#0D201E] dark:text-[#50C2B8]'
                  : 'text-[#47635E] dark:text-[#A7C5BF]'
              }`}
            >
              {t.jobs.topMatches}
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-white dark:bg-[#0D201E] text-[#0D201E] dark:text-[#50C2B8]'
                  : 'text-[#47635E] dark:text-[#A7C5BF]'
              }`}
            >
              {t.jobs.browseAll}
            </button>
          </div>
          <button
            onClick={() => navigate('voice')}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#50C2B8] text-[#0D201E] text-xs font-semibold hover:bg-[#3eb0a6] cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            Update by Voice
          </button>
        </div>
      </div>

      {/* Active Profile Summary Line */}
      <div className="mb-6 p-4 rounded-xl bg-white dark:bg-[#19332F]/70 border border-slate-200 dark:border-[#244640] flex flex-wrap items-center justify-between gap-3 text-xs text-[#47635E] dark:text-[#A7C5BF]">
        <div>
          <span className="font-semibold text-[#0D201E] dark:text-white">
            Matching Profile{!workerProfile ? ' (Sample Driver Profile)' : ''}:
          </span>{' '}
          <span>{activeProfile.occupation || 'Any Occupation'}</span>
          <span aria-hidden="true"> · </span>
          <span>{activeProfile.location || 'Location not set'}</span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono tabular-nums">
            {activeProfile.experience_years ?? 'N/A'} yrs
          </span>
          <span aria-hidden="true"> · </span>
          <span className="font-mono tabular-nums">
            {activeProfile.wage_expectation ? `₹${activeProfile.wage_expectation.toLocaleString('en-IN')}/mo` : 'Wage not set'}
          </span>
        </div>
        <span className="text-[#B45309] dark:text-[#FBBF24]">{t.common.syntheticLabel}</span>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 mb-8">
        <label className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#47635E] dark:text-[#A7C5BF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search job title, skill, employer..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] text-sm"
          />
        </label>
        <select
          aria-label="Filter by category"
          value={selectedCategoryFilter}
          onChange={(e) => setSelectedCategoryFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] text-sm"
        >
          <option value="All">All Occupations</option>
          {OCCUPATIONS.map((occ) => (
            <option key={occ} value={occ}>
              {occ}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by location"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] text-sm"
        >
          <option value="All">All Locations</option>
          {Object.keys(HYDERABAD_LOCATIONS).map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by job type"
          value={jobTypeFilter}
          onChange={(e) => setJobTypeFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] text-sm"
        >
          <option value="All">All Job Types</option>
          <option value="Full-time">Full-time</option>
          <option value="Part-time">Part-time</option>
          <option value="Daily Wage">Daily Wage</option>
          <option value="Contract">Contract</option>
        </select>
        <select
          aria-label="Minimum monthly salary"
          value={minSalary}
          onChange={(e) => setMinSalary(Number(e.target.value))}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] text-sm"
        >
          <option value={0}>Any Salary</option>
          <option value={12000}>₹12,000+</option>
          <option value={15000}>₹15,000+</option>
          <option value={18000}>₹18,000+</option>
          <option value={22000}>₹22,000+</option>
        </select>
      </div>

      {/* Min Match Slider */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#47635E] dark:text-[#A7C5BF]">
        <label className="flex items-center gap-3">
          <span>Minimum match score: <strong className="font-mono tabular-nums text-[#0D201E] dark:text-white">{minMatch}%</strong></span>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={minMatch}
            onChange={(e) => setMinMatch(Number(e.target.value))}
            className="w-36 accent-[#50C2B8]"
          />
        </label>
        <span>{t.jobs.rankingFormulaNote}</span>
      </div>

      {/* Job Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 rounded-2xl bg-slate-200/70 dark:bg-[#19332F]/60 animate-pulse" />
          ))}
        </div>
      ) : displayList.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
          <p className="text-base font-medium text-[#0D201E] dark:text-white">{t.jobs.noMatches}</p>
          <button
            onClick={() => {
              setSelectedCategoryFilter('All');
              setLocationFilter('All');
              setJobTypeFilter('All');
              setMinSalary(0);
              setMinMatch(0);
              setSearch('');
            }}
            className="mt-4 px-5 py-2 rounded-lg bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayList.map((job) => {
            const hasScore = 'score' in job;
            const isSaved = savedJobIds.includes(job.id);
            const isApplied = appliedJobIds.has(job.id);
            return (
              <article
                key={job.id}
                className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 flex flex-col justify-between gap-5 hover:border-[#50C2B8]/70 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                        <span>{job.employerName}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{job.jobType}</span>
                        {job.isDemoShowcase && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-[#B45309] dark:text-[#FBBF24]">Demo Showcase Example</span>
                          </>
                        )}
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-[#0D201E] dark:text-white truncate">
                        {job.title}
                      </h2>
                    </div>

                    {hasScore && (
                      <div className="text-right shrink-0">
                        <p className="text-2xl font-bold font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
                          {job.score.matchPercentage}%
                        </p>
                        <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">match score</p>
                      </div>
                    )}
                  </div>

                  <p className="mt-3 text-sm text-[#47635E] dark:text-[#A7C5BF] line-clamp-2 leading-relaxed">
                    {job.description}
                  </p>

                  {/* Unboxed quiet metadata row */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                    <span className="font-mono font-semibold tabular-nums text-[#0D201E] dark:text-white">
                      ₹{job.offeredWage.toLocaleString('en-IN')}
                      <span className="font-sans font-normal text-xs text-[#47635E] dark:text-[#A7C5BF]">
                        {t.jobs.perMonth}
                      </span>
                    </span>
                    <span className="text-xs text-[#47635E] dark:text-[#A7C5BF] inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {job.location}
                      {hasScore && job.score.distanceKm !== null && (
                        <span className="font-mono tabular-nums"> ({job.score.distanceKm} km)</span>
                      )}
                    </span>
                    <span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                      {job.requiredExperienceYears === 0
                        ? t.jobs.fresher
                        : `${job.requiredExperienceYears} ${t.jobs.years} req.`}
                    </span>
                    <span className="text-xs text-[#47635E] dark:text-[#A7C5BF] font-mono tabular-nums">
                      {job.vacancies} {t.jobs.vacancies}
                    </span>
                  </div>

                  {hasScore && job.score.matchingSkills.length > 0 && (
                    <p className="mt-2.5 text-xs text-[#0E6F68] dark:text-[#50C2B8]">
                      Matching skills: {job.score.matchingSkills.join(' · ')}
                    </p>
                  )}
                </div>

                {/* Action buttons */}
                <div className="pt-4 border-t border-slate-200 dark:border-[#244640] flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void handleApply(job)}
                    disabled={isApplied || applyingId === job.id}
                    className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isApplied
                        ? 'bg-slate-200 dark:bg-[#0D201E] text-[#47635E] dark:text-[#A7C5BF] cursor-default'
                        : 'bg-[#50C2B8] text-[#0D201E] hover:bg-[#3eb0a6]'
                    }`}
                  >
                    {isApplied ? t.jobs.applied : applyingId === job.id ? 'Applying...' : t.jobs.applyNow}
                  </button>
                  <button
                    onClick={() => readJobAloud(job)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium hover:border-[#50C2B8] cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {t.jobs.listen}
                  </button>
                  {hasScore && (
                    <button
                      onClick={() => setActiveWhyJob(job)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium text-[#B45309] dark:text-[#FBBF24] hover:border-[#FBBF24] cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {t.jobs.whyMatch}
                    </button>
                  )}
                  <button
                    onClick={() => setDetailJob(job)}
                    className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium hover:border-[#50C2B8] cursor-pointer"
                  >
                    {t.jobs.viewDetails}
                  </button>
                  <button
                    onClick={() => void toggleSaveJob(job.id)}
                    aria-label={isSaved ? 'Unsave job' : 'Save job'}
                    className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      isSaved
                        ? 'border-[#50C2B8] bg-[#50C2B8]/15 text-[#0E6F68] dark:text-[#50C2B8]'
                        : 'border-slate-300 dark:border-[#2a4d47] text-[#47635E] dark:text-[#A7C5BF]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Why This Match Modal */}
      {activeWhyJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#2a4d47] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">Hybrid Ranking Breakdown</p>
                <h3 className="text-xl font-bold text-[#0D201E] dark:text-white mt-0.5">
                  {activeWhyJob.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveWhyJob(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-[#0D201E] cursor-pointer"
                aria-label="Close breakdown"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {[
                {
                  label: 'Semantic Similarity (S)',
                  weight: activeWhyJob.score.weightsUsed.alpha,
                  value: activeWhyJob.score.semanticNormalized,
                  note: activeWhyJob.score.engine,
                  color: 'bg-[#50C2B8]',
                },
                {
                  label: 'Experience Compatibility (E)',
                  weight: activeWhyJob.score.weightsUsed.beta,
                  value: activeWhyJob.score.experience,
                  note: `min(1, ${activeProfile.experience_years ?? 'N/A'} / ${activeWhyJob.requiredExperienceYears || 0})`,
                  color: 'bg-[#38bdf8]',
                },
                {
                  label: 'Location Compatibility (L — displayed separately)',
                  weight: activeWhyJob.score.weightsUsed.gamma,
                  value: activeWhyJob.score.location,
                  note:
                    activeWhyJob.score.distanceKm !== null
                      ? `${activeWhyJob.score.distanceKm} km via Haversine`
                      : 'Location unavailable',
                  color: 'bg-slate-400',
                },
                {
                  label: 'Wage Compatibility (W)',
                  weight: activeWhyJob.score.weightsUsed.delta,
                  value: activeWhyJob.score.wage,
                  note: `min(1, ₹${activeWhyJob.offeredWage} / ₹${activeProfile.wage_expectation ?? 'N/A'})`,
                  color: 'bg-[#FBBF24]',
                },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0D201E] dark:text-white">{row.label}</span>
                    <span className="font-mono tabular-nums text-[#47635E] dark:text-[#A7C5BF]">
                      {row.value !== null ? `${Math.round(row.value * 100)}%` : 'Excluded'} · w={row.weight.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-[#0D201E] overflow-hidden">
                    <div
                      className={`h-full ${row.color}`}
                      style={{ width: `${row.value !== null ? Math.round(row.value * 100) : 0}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#47635E] dark:text-[#A7C5BF]">{row.note}</p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-[#244640] flex items-center justify-between">
              <div className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                <p>R = αS + βE + γL + δW (ranking score, not hiring probability)</p>
                {activeWhyJob.score.weightsRenormalized && (
                  <p className="text-[#B45309] dark:text-[#FBBF24] mt-0.5">
                    Weights renormalized because an optional profile field was null.
                  </p>
                )}
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
                {activeWhyJob.score.matchPercentage}%
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Job Details Modal */}
      {detailJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#2a4d47] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">{detailJob.employerName} · {detailJob.language}</p>
                <h3 className="text-xl font-bold text-[#0D201E] dark:text-white mt-0.5">{detailJob.title}</h3>
              </div>
              <button onClick={() => setDetailJob(null)} className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-[#0D201E] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">{detailJob.description}</p>
            <div className="grid grid-cols-2 gap-3 text-sm pt-2">
              <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Monthly Salary</span><p className="font-mono font-semibold tabular-nums">₹{detailJob.offeredWage.toLocaleString('en-IN')}</p></div>
              <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Location</span><p className="font-semibold">{detailJob.location}</p></div>
              <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Experience</span><p className="font-semibold">{detailJob.requiredExperienceYears} yrs</p></div>
              <div><span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Vacancies</span><p className="font-mono font-semibold tabular-nums">{detailJob.vacancies}</p></div>
            </div>
            <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
              Required Skills: {detailJob.requiredSkills.join(' · ')}
            </p>
            <div className="pt-4 border-t border-slate-200 dark:border-[#244640] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <a
                  href={buildGoogleMapsUrl(detailJob.location)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  View Location
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  onClick={() => void handleReport(detailJob.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#47635E] dark:text-[#A7C5BF] hover:text-red-500 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report listing
                </button>
              </div>
              <button
                onClick={() => {
                  void handleApply(detailJob);
                  setDetailJob(null);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer"
              >
                {t.jobs.applyNow}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
