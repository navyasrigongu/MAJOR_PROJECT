import React, { useState } from 'react';
import { Download, Printer, Upload } from 'lucide-react';
import type { EvaluationDatasetItem, EvaluationMetricsResult } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

const TEMPLATE_JSON: EvaluationDatasetItem[] = [
  {
    id: 'sample-1',
    referenceTranscript: 'I am a driver with three years of experience in Madhapur expecting 20000 rupees',
    predictedTranscript: 'I am a driver with 3 years of experience in Madhapur expecting 20000 rupees',
    expectedProfile: {
      occupation: 'Driver',
      experience_years: 3,
      location: 'Madhapur',
      wage_expectation: 20000,
      skills: ['Driving'],
    },
    predictedProfile: {
      occupation: 'Driver',
      experience_years: 3,
      location: 'Madhapur',
      wage_expectation: 20000,
      skills: ['Driving'],
    },
    relevantJobIds: ['job-demo-showcase-001', 'job-syn-003'],
    rankedJobIds: ['job-demo-showcase-001', 'job-syn-009', 'job-syn-003', 'job-syn-012', 'job-syn-015'],
    matchingLatencyMs: 12.1,
    endToEndLatencyMs: 1420,
  },
];

export function LiveEvaluationPage() {
  const { toast, t } = useApp();
  const [label, setLabel] = useState('Custom Annotated Set');
  const [k, setK] = useState(5);
  const [jsonInput, setJsonInput] = useState('');
  const [result, setResult] = useState<EvaluationMetricsResult | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonInput(String(reader.result || ''));
      setLabel(file.name.replace(/\.(json|csv)$/i, ''));
      toast('Dataset file loaded. Click Run Evaluation to compute metrics.', 'info');
    };
    reader.readAsText(file);
  };

  const handleEvaluate = async () => {
    let items: EvaluationDatasetItem[];
    try {
      const parsed = JSON.parse(jsonInput);
      items = Array.isArray(parsed) ? parsed : parsed.items;
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('JSON must be a non-empty array of evaluation items.');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invalid JSON dataset.', 'error');
      return;
    }

    setBusy(true);
    try {
      const res = await apiFetch<{ result: EvaluationMetricsResult }>('/api/evaluation/run', {
        method: 'POST',
        body: JSON.stringify({ label, k, items }),
      });
      setResult(res.result);
      toast('Evaluation metrics calculated from uploaded annotations.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Evaluation failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (!result) return;
    const rows = [
      ['Metric', 'Value'],
      ['Label', result.label],
      ['Item Count', String(result.itemCount)],
      ['K', String(result.k)],
      ['WER', result.wer ?? t.common.notEvaluated],
      ['CER', result.cer ?? t.common.notEvaluated],
      ['Profile Precision', result.profilePrecision ?? t.common.notEvaluated],
      ['Profile Recall', result.profileRecall ?? t.common.notEvaluated],
      ['Profile F1', result.profileF1 ?? t.common.notEvaluated],
      [`Precision@${result.k}`, result.precisionAtK ?? t.common.notEvaluated],
      [`Recall@${result.k}`, result.recallAtK ?? t.common.notEvaluated],
      [`NDCG@${result.k}`, result.ndcgAtK ?? t.common.notEvaluated],
      ['MRR', result.mrr ?? t.common.notEvaluated],
      ['Median Matching Latency (ms)', result.medianMatchingLatencyMs ?? t.common.notEvaluated],
      ['95th Pct Matching Latency (ms)', result.p95MatchingLatencyMs ?? t.common.notEvaluated],
      ['Median End-to-End Latency (ms)', result.medianEndToEndLatencyMs ?? t.common.notEvaluated],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaam-saathi-eval-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fmt = (v: number | null, suffix = '') => (v === null ? t.common.notEvaluated : `${v}${suffix}`);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8]">Empirical Verification</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#0D201E] dark:text-white">
            Live Model Evaluation
          </h1>
          <p className="mt-2 text-sm text-[#47635E] dark:text-[#A7C5BF] max-w-2xl">
            Metrics are calculated strictly when reference transcripts, expected profiles, or relevance judgments are supplied. Missing components display &ldquo;{t.common.notEvaluated}&rdquo;.
          </p>
        </div>
        <div className="flex gap-2 no-print">
          <button
            onClick={handleExportCsv}
            disabled={!result}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-4 no-print">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Upload Annotated Dataset (JSON)</h2>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8] hover:underline cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Load file</span>
              <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="sr-only" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3 text-sm">
            <label className="col-span-2">
              <span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">Run Label</span>
              <input value={label} onChange={(e) => setLabel(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47]" />
            </label>
            <label>
              <span className="text-xs text-[#47635E] dark:text-[#A7C5BF]">K Cutoff</span>
              <input type="number" min={1} max={20} value={k} onChange={(e) => setK(Number(e.target.value))} className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] font-mono tabular-nums" />
            </label>
          </div>

          <textarea
            rows={11}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder="Paste an array of EvaluationDatasetItem JSON objects..."
            className="w-full p-3 rounded-xl bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] font-mono text-xs leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setJsonInput(JSON.stringify(TEMPLATE_JSON, null, 2))}
              className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24] hover:underline cursor-pointer"
            >
              Insert schema template (1 sample row)
            </button>
            <button
              type="button"
              disabled={busy || !jsonInput.trim()}
              onClick={() => void handleEvaluate()}
              className="px-6 py-2.5 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Evaluating...' : 'Run Evaluation'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-4">
          <h2 className="text-lg font-bold">Computed Evaluation Results</h2>
          <p className="text-xs text-[#47635E] dark:text-[#A7C5BF]">
            {result ? `${result.label} · ${result.itemCount} items · K=${result.k}` : 'No evaluation dataset executed yet.'}
          </p>

          <dl className="divide-y divide-slate-200 dark:divide-[#244640] text-sm">
            {[
              ['Word Error Rate (WER)', result ? fmt(result.wer) : t.common.notEvaluated],
              ['Character Error Rate (CER)', result ? fmt(result.cer) : t.common.notEvaluated],
              ['Profile Extraction Precision', result ? fmt(result.profilePrecision) : t.common.notEvaluated],
              ['Profile Extraction Recall', result ? fmt(result.profileRecall) : t.common.notEvaluated],
              ['Profile Extraction F1-score', result ? fmt(result.profileF1) : t.common.notEvaluated],
              [`Precision@${result?.k ?? k}`, result ? fmt(result.precisionAtK) : t.common.notEvaluated],
              [`Recall@${result?.k ?? k}`, result ? fmt(result.recallAtK) : t.common.notEvaluated],
              [`NDCG@${result?.k ?? k}`, result ? fmt(result.ndcgAtK) : t.common.notEvaluated],
              ['Mean Reciprocal Rank (MRR)', result ? fmt(result.mrr) : t.common.notEvaluated],
              ['Median Matching Latency', result ? fmt(result.medianMatchingLatencyMs, ' ms') : t.common.notEvaluated],
              ['95th Percentile Matching Latency', result ? fmt(result.p95MatchingLatencyMs, ' ms') : t.common.notEvaluated],
              ['Median End-to-End Response Time', result ? fmt(result.medianEndToEndLatencyMs, ' ms') : t.common.notEvaluated],
            ].map(([name, val]) => (
              <div key={name} className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[#47635E] dark:text-[#A7C5BF]">{name}</dt>
                <dd className={`font-mono text-xs tabular-nums ${val === t.common.notEvaluated ? 'text-[#47635E] dark:text-[#A7C5BF]' : 'font-semibold text-[#0E6F68] dark:text-[#50C2B8]'}`}>
                  {val}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
