import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Pin,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import type { AnalysisRecord, NegativeSeverity, UrgencyLevel } from '../types/analysis';

interface AnalysisViewProps {
  record: AnalysisRecord;
  onToggleLike: (id: string) => void;
  onTogglePin: (id: string) => void;
  onExportHtml: () => void;
}

const URGENCY_CONFIG: Record<
  UrgencyLevel,
  { label: string; textClass: string }
> = {
  routine: { label: 'Routine care', textClass: 'text-emerald-700' },
  monitor: { label: 'Monitor closely', textClass: 'text-amber-700' },
  prompt: { label: 'Prompt follow-up', textClass: 'text-orange-700' },
  urgent: { label: 'Urgent attention', textClass: 'text-rose-700' },
};

const SEVERITY_CONFIG: Record<
  NegativeSeverity,
  { label: string; textClass: string }
> = {
  watch: { label: 'Watch', textClass: 'text-amber-700' },
  moderate: { label: 'Moderate concern', textClass: 'text-orange-700' },
  high: { label: 'High attention', textClass: 'text-rose-700' },
};

function formatSummaryText(record: AnalysisRecord): string {
  const { analysis, vitals, symptoms, createdAt, source } = record;
  const lines: string[] = [
    `ClairMed Analysis — ${analysis.title}`,
    `Date: ${new Date(createdAt).toLocaleString()}`,
    `Mode: ${source === 'ai' ? 'AI Analysis' : 'Offline Reference'}`,
    `Urgency: ${URGENCY_CONFIG[analysis.urgency].label}`,
    '',
    `Overview: ${analysis.overview}`,
    '',
    'Reported Symptoms:',
    symptoms,
  ];

  const vitalParts: string[] = [];
  if (vitals.age) vitalParts.push(`Age ${vitals.age}`);
  if (vitals.sex) vitalParts.push(vitals.sex);
  if (vitals.duration) vitalParts.push(`Duration ${vitals.duration}`);
  if (vitals.temperature) vitalParts.push(`Temp ${vitals.temperature}°${vitals.temperatureUnit}`);
  if (vitals.bloodPressure) vitalParts.push(`BP ${vitals.bloodPressure} mmHg`);
  if (vitals.heartRate) vitalParts.push(`HR ${vitals.heartRate} bpm`);
  if (vitals.spo2) vitalParts.push(`SpO2 ${vitals.spo2}%`);
  if (vitalParts.length > 0) {
    lines.push('', `Vitals: ${vitalParts.join(' · ')}`);
  }

  lines.push('', 'Potential Negative Points & Risks:');
  analysis.negativePoints.forEach((p, idx) => {
    lines.push(`${idx + 1}. [${SEVERITY_CONFIG[p.severity].label}] ${p.title}: ${p.detail}`);
  });

  lines.push('', 'Positive Recommendations & Analysis:');
  analysis.positiveRecommendations.forEach((p, idx) => {
    lines.push(`${idx + 1}. [${p.category}] ${p.title}: ${p.detail}`);
  });

  if (analysis.redFlags.length > 0) {
    lines.push('', 'When to seek urgent care:');
    analysis.redFlags.forEach((f) => lines.push(`- ${f}`));
  }

  if (analysis.clinicianQuestions.length > 0) {
    lines.push('', 'Questions for your clinician:');
    analysis.clinicianQuestions.forEach((q) => lines.push(`- ${q}`));
  }

  return lines.join('\n');
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  record,
  onToggleLike,
  onTogglePin,
  onExportHtml,
}) => {
  const [copied, setCopied] = useState(false);

  const urgencyInfo = URGENCY_CONFIG[record.analysis.urgency];
  const timestamp = new Date(record.createdAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const vitalSummary: string[] = [];
  if (record.vitals.age) vitalSummary.push(`Age ${record.vitals.age}`);
  if (record.vitals.duration) vitalSummary.push(`${record.vitals.duration}`);
  if (record.vitals.temperature) {
    vitalSummary.push(`${record.vitals.temperature}°${record.vitals.temperatureUnit}`);
  }
  if (record.vitals.bloodPressure) vitalSummary.push(`${record.vitals.bloodPressure} mmHg`);
  if (record.vitals.heartRate) vitalSummary.push(`${record.vitals.heartRate} bpm`);
  if (record.vitals.spo2) vitalSummary.push(`SpO₂ ${record.vitals.spo2}%`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatSummaryText(record));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section aria-label="Analysis results" className="space-y-6">
      {/* Header & Interactive Action Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {record.analysis.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className={`font-semibold ${urgencyInfo.textClass}`}>
              {urgencyInfo.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{timestamp}</span>
            <span aria-hidden="true">·</span>
            <span>
              {record.source === 'ai' ? 'AI Analysis' : 'Offline Reference'}
            </span>
            {record.pinned && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-teal-700">Pinned result</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={() => onToggleLike(record.id)}
            aria-pressed={record.liked}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              record.liked
                ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Heart
              className="h-3.5 w-3.5"
              fill={record.liked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>{record.liked ? 'Liked' : 'Like'}</span>
            <span className="font-mono tabular-nums">({record.likeCount})</span>
          </button>

          <button
            type="button"
            onClick={() => onTogglePin(record.id)}
            aria-pressed={record.pinned}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              record.pinned
                ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Pin
              className="h-3.5 w-3.5"
              fill={record.pinned ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>{record.pinned ? 'Pinned' : 'Pin'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={onExportHtml}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save HTML</span>
          </button>
        </div>
      </div>

      {/* Overview & Input Context */}
      <div className="space-y-2 border-b border-slate-200 pb-5">
        <p className="max-w-4xl text-[15px] leading-relaxed text-slate-700">
          {record.analysis.overview}
        </p>
        {vitalSummary.length > 0 && (
          <p className="font-mono text-xs tabular-nums text-slate-500">
            Submitted vitals: {vitalSummary.join(' · ')}
          </p>
        )}
      </div>

      {/* Urgent Care Notice if applicable */}
      {record.analysis.urgency === 'urgent' && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Urgent clinical evaluation recommended</p>
            <p className="text-rose-800">
              Your entered information includes signs that should be assessed promptly by a licensed clinician or emergency medical service rather than monitored solely at home.
            </p>
          </div>
        </div>
      )}

      {/* Two-Column Analysis Layout */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Left Column: Potential Negative Points */}
        <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-rose-950">
                  Potential Negative Points & Risks
                </h3>
                <p className="text-xs text-rose-800">
                  Warning signs, uncertainties, and contributing factors
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-rose-800 whitespace-nowrap shrink-0">
              {record.analysis.negativePoints.length} items
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-between p-6">
            <div className="divide-y divide-slate-100">
              {record.analysis.negativePoints.map((point, index) => {
                const sev = SEVERITY_CONFIG[point.severity] || SEVERITY_CONFIG.watch;
                return (
                  <div
                    key={`${point.title}-${index}`}
                    className={index === 0 ? 'pb-4' : 'py-4'}
                  >
                    <div className="mb-1 flex items-center gap-2 text-xs">
                      <span className="font-mono tabular-nums text-slate-400">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className={`font-semibold ${sev.textClass}`}>
                        {sev.label}
                      </span>
                    </div>
                    <h4 className="text-[15px] font-semibold text-slate-900">
                      {point.title}
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      {point.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            {record.analysis.redFlags.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold text-rose-900">
                  When to seek urgent care
                </h4>
                <ul className="mt-2 space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 list-disc marker:text-rose-400">
                  {record.analysis.redFlags.map((flag, i) => (
                    <li key={i}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>

        {/* Right Column: Positive Recommendations & Analysis */}
        <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-emerald-200 bg-emerald-50 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-emerald-950">
                  Positive Recommendations & Analysis
                </h3>
                <p className="text-xs text-emerald-800">
                  Actionable care steps, monitoring, and follow-up guidance
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-medium tabular-nums text-emerald-800 whitespace-nowrap shrink-0">
              {record.analysis.positiveRecommendations.length} steps
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-between p-6">
            <div className="divide-y divide-slate-100">
              {record.analysis.positiveRecommendations.map((item, index) => (
                <div
                  key={`${item.title}-${index}`}
                  className={index === 0 ? 'pb-4' : 'py-4'}
                >
                  <div className="mb-1 flex items-center gap-2 text-xs">
                    <span className="font-mono tabular-nums text-slate-400">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {item.category}
                    </span>
                  </div>
                  <h4 className="text-[15px] font-semibold text-slate-900">
                    {item.title}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>

            {record.analysis.clinicianQuestions.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <h4 className="text-xs font-semibold text-emerald-900">
                  Questions to ask your clinician
                </h4>
                <ul className="mt-2 space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 list-disc marker:text-emerald-500">
                  {record.analysis.clinicianQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  );
};
