import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, Plus } from 'lucide-react';
import { HYDERABAD_LOCATIONS, OCCUPATIONS } from '../../shared/math.ts';
import type {
  ApplicationRecord,
  ApplicationStatus,
  EmployerProfile,
  JobPosting,
  JobType,
  LanguageName,
  Occupation,
  HyderabadLocation,
} from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface RecommendedWorkerItem {
  workerId: string;
  workerName: string;
  occupation: string | null;
  location: string | null;
  experience_years: number | null;
  wage_expectation: number | null;
  language: string;
  skills: string[];
  forJobTitle: string;
  matchPercentage: number;
  isSynthetic?: boolean;
}

const STATUS_OPTIONS: ApplicationStatus[] = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Selected',
  'Rejected',
];

export function EmployerDashboard() {
  const { user, navigate, logout, toast } = useApp();
  const [employer, setEmployer] = useState<EmployerProfile | null>(null);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [recWorkers, setRecWorkers] = useState<RecommendedWorkerItem[]>([]);
  const [tab, setTab] = useState<'jobs' | 'post' | 'applications' | 'workers' | 'company'>('jobs');
  const [dispatchSummary, setDispatchSummary] = useState<{
    jobTitle: string;
    eligibleWorkersChecked: number;
    notificationsCreated: number;
    nearbyAlertsCreated: number;
    pushDelivered: number;
    vapidConfigured: boolean;
  } | null>(null);

  const [jobForm, setJobForm] = useState({
    title: '',
    occupation: 'Electrician' as Occupation,
    description: '',
    language: 'English' as LanguageName,
    requiredSkills: 'Wiring, Switchboard Installation',
    requiredExperienceYears: 2,
    offeredWage: 20000,
    location: 'Madhapur' as HyderabadLocation,
    jobType: 'Full-time' as JobType,
    vacancies: 2,
  });

  const loadDashboard = useCallback(async () => {
    if (!user || user.role !== 'employer') return;
    try {
      const res = await apiFetch<{
        employer: EmployerProfile;
        jobs: JobPosting[];
        applications: ApplicationRecord[];
        recommendedWorkers: RecommendedWorkerItem[];
      }>('/api/employer/dashboard');
      setEmployer(res.employer);
      setJobs(res.jobs);
      setApplications(res.applications);
      setRecWorkers(res.recommendedWorkers);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load employer dashboard.', 'error');
    }
  }, [user, toast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (!user || user.role !== 'employer') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#0D201E] dark:text-white">Employer Dashboard</h1>
        <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">
          Sign in or register an employer account to post jobs, shortlist candidates, and view matching workers.
        </p>
        <button
          onClick={() => navigate('auth')}
          className="px-6 py-2.5 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer"
        >
          Sign In / Register Employer
        </button>
      </div>
    );
  }

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{
        job: JobPosting;
        notificationSummary: {
          eligibleWorkersChecked: number;
          notificationsCreated: number;
          nearbyAlertsCreated: number;
          pushDelivered: number;
          vapidConfigured: boolean;
        } | null;
      }>('/api/employer/jobs', {
        method: 'POST',
        body: JSON.stringify({
          ...jobForm,
          requiredSkills: jobForm.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        }),
      });
      if (res.notificationSummary) {
        setDispatchSummary({
          jobTitle: res.job.title,
          ...res.notificationSummary,
        });
        toast(
          `Job published. ${res.notificationSummary.notificationsCreated} matching worker alert(s) dispatched.`,
          'success',
        );
      } else {
        toast('Job vacancy posted successfully.', 'success');
      }
      setJobForm((f) => ({ ...f, title: '', description: '' }));
      setTab('jobs');
      await loadDashboard();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to post job.', 'error');
    }
  };

  const handleToggleJobStatus = async (job: JobPosting) => {
    try {
      await apiFetch(`/api/employer/jobs/${job.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: job.status === 'active' ? 'closed' : 'active' }),
      });
      toast(`Job marked ${job.status === 'active' ? 'closed' : 'active'}.`, 'success');
      await loadDashboard();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update job.', 'error');
    }
  };

  const handleStatusChange = async (appId: string, status: ApplicationStatus) => {
    try {
      await apiFetch(`/api/employer/applications/${appId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast(`Candidate updated to ${status}.`, 'success');
      await loadDashboard();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update application.', 'error');
    }
  };

  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employer) return;
    try {
      await apiFetch('/api/employer/profile', {
        method: 'PUT',
        body: JSON.stringify({
          companyName: employer.companyName,
          contactPerson: employer.contactPerson,
          phone: employer.phone,
          location: employer.location,
          industry: employer.industry,
          description: employer.description,
        }),
      });
      toast('Company profile saved.', 'success');
      await loadDashboard();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8]">
            Employer Workspace · {employer?.verified ? 'Verified' : 'Pending Verification'}
          </p>
          <h1 className="text-3xl font-bold text-[#0D201E] dark:text-white">
            {employer?.companyName || user.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('post')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#50C2B8] text-[#0D201E] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Post New Job
          </button>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
          <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Active Vacancies</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{jobs.filter((j) => j.status === 'active').length}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
          <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Total Applications</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums">{applications.length}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
          <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Shortlisted</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
            {applications.filter((a) => a.status === 'Shortlisted' || a.status === 'Interview Scheduled' || a.status === 'Selected').length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640]">
          <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Matched Workers</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B45309] dark:text-[#FBBF24]">
            {recWorkers.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#1f3d38] pb-3">
        {[
          { id: 'jobs' as const, label: 'My Job Postings' },
          { id: 'post' as const, label: 'Post New Job' },
          { id: 'applications' as const, label: `Applicants (${applications.length})` },
          { id: 'workers' as const, label: 'Recommended Workers' },
          { id: 'company' as const, label: 'Company Profile' },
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

      {dispatchSummary && (
        <div className="rounded-xl border border-[#50C2B8]/60 bg-[#50C2B8]/10 px-5 py-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-[#0D201E] dark:text-white">
              Alerts dispatched for &ldquo;{dispatchSummary.jobTitle}&rdquo;
            </p>
            <p className="text-xs text-[#324D48] dark:text-[#D1E4DF]">
              Checked {dispatchSummary.eligibleWorkersChecked} registered worker profile(s) · Sent{' '}
              <strong>{dispatchSummary.notificationsCreated}</strong> personalized in-app alert(s) ({dispatchSummary.nearbyAlertsCreated} nearby).{' '}
              {dispatchSummary.vapidConfigured
                ? `${dispatchSummary.pushDelivered} background push notification(s) delivered.`
                : 'Background Web Push is not configured on this server (VAPID keys missing).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDispatchSummary(null)}
            className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab === 'jobs' && (
        <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-[#244640] text-xs text-[#47635E] dark:text-[#A7C5BF]">
              <tr>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-right">Salary</th>
                <th className="py-3 px-4 text-right">Vacancies</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#244640]">
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="py-3 px-4 font-semibold">{job.title}</td>
                  <td className="py-3 px-4 text-[#47635E] dark:text-[#A7C5BF]">{job.location}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">₹{job.offeredWage.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{job.vacancies}</td>
                  <td className="py-3 px-4 capitalize">{job.status}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => void handleToggleJobStatus(job)}
                      className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer"
                    >
                      {job.status === 'active' ? 'Close' : 'Reopen'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'post' && (
        <form onSubmit={handlePostJob} className="max-w-2xl rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-4">
          <h2 className="text-lg font-bold">Post a Job Vacancy</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Job title</span>
              <input required value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Occupation</span>
              <select value={jobForm.occupation} onChange={(e) => setJobForm({ ...jobForm, occupation: e.target.value as Occupation })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]">
                {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Location</span>
              <select value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value as HyderabadLocation })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]">
                {Object.keys(HYDERABAD_LOCATIONS).map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Monthly salary (₹)</span>
              <input type="number" min={1000} required value={jobForm.offeredWage} onChange={(e) => setJobForm({ ...jobForm, offeredWage: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] font-mono tabular-nums" />
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Experience required (years)</span>
              <input type="number" min={0} max={30} required value={jobForm.requiredExperienceYears} onChange={(e) => setJobForm({ ...jobForm, requiredExperienceYears: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] font-mono tabular-nums" />
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Vacancies</span>
              <input type="number" min={1} max={100} required value={jobForm.vacancies} onChange={(e) => setJobForm({ ...jobForm, vacancies: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] font-mono tabular-nums" />
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Job type</span>
              <select value={jobForm.jobType} onChange={(e) => setJobForm({ ...jobForm, jobType: e.target.value as JobType })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]">
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Daily Wage">Daily Wage</option>
                <option value="Contract">Contract</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-[#47635E] dark:text-[#A7C5BF]">Listing language</span>
              <select value={jobForm.language} onChange={(e) => setJobForm({ ...jobForm, language: e.target.value as LanguageName })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]">
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Telugu">Telugu</option>
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-[#47635E] dark:text-[#A7C5BF]">Required skills (comma-separated)</span>
            <input required value={jobForm.requiredSkills} onChange={(e) => setJobForm({ ...jobForm, requiredSkills: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
          </label>
          <label className="block text-sm">
            <span className="text-[#47635E] dark:text-[#A7C5BF]">Job description</span>
            <textarea rows={3} required minLength={10} value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
          </label>
          <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer">
            Publish Job Posting
          </button>
        </form>
      )}

      {tab === 'applications' && (
        <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] overflow-x-auto">
          {applications.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#47635E] dark:text-[#A7C5BF]">No applications received for your jobs yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-[#244640] text-xs text-[#47635E] dark:text-[#A7C5BF]">
                <tr>
                  <th className="py-3 px-4">Candidate</th>
                  <th className="py-3 px-4">Job</th>
                  <th className="py-3 px-4 text-right">Experience</th>
                  <th className="py-3 px-4 text-right">Match</th>
                  <th className="py-3 px-4">Hiring Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#244640]">
                {applications.map((app) => (
                  <tr key={app.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{app.workerName}</p>
                      <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">{app.workerOccupation} · {app.workerLocation || 'N/A'}</p>
                    </td>
                    <td className="py-3 px-4">{app.jobTitle}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{app.workerExperience ?? 'N/A'} yrs</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">{app.matchPercentage}%</td>
                    <td className="py-3 px-4">
                      <select
                        value={app.status}
                        onChange={(e) => void handleStatusChange(app.id, e.target.value as ApplicationStatus)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-xs"
                      >
                        {STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'workers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {recWorkers.map((w, idx) => (
            <div key={`${w.workerId}-${idx}`} className="p-5 rounded-xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[#0D201E] dark:text-white">{w.workerName}</p>
                  <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">{w.occupation} · {w.location}</p>
                </div>
                <span className="font-mono font-bold tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">{w.matchPercentage}%</span>
              </div>
              <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
                {w.experience_years ?? 'N/A'} yrs · ₹{w.wage_expectation?.toLocaleString('en-IN') ?? 'N/A'}/mo · {w.language}
              </p>
              <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                For: {w.forJobTitle} {w.isSynthetic ? '(Synthetic)' : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'company' && employer && (
        <form onSubmit={handleUpdateCompany} className="max-w-xl rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-4">
          <label className="block text-sm">
            <span className="text-[#47635E] dark:text-[#A7C5BF]">Company Name</span>
            <input required value={employer.companyName} onChange={(e) => setEmployer({ ...employer, companyName: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
          </label>
          <label className="block text-sm">
            <span className="text-[#47635E] dark:text-[#A7C5BF]">Contact Person</span>
            <input required value={employer.contactPerson} onChange={(e) => setEmployer({ ...employer, contactPerson: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
          </label>
          <label className="block text-sm">
            <span className="text-[#47635E] dark:text-[#A7C5BF]">Phone</span>
            <input value={employer.phone} onChange={(e) => setEmployer({ ...employer, phone: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
          </label>
          <label className="block text-sm">
            <span className="text-[#47635E] dark:text-[#A7C5BF]">Description</span>
            <textarea rows={3} value={employer.description} onChange={(e) => setEmployer({ ...employer, description: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
          </label>
          <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold cursor-pointer">
            Save Company Profile
          </button>
        </form>
      )}
    </div>
  );
}
