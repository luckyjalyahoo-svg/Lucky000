import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  Pin,
} from 'lucide-react';
import {
  EMPTY_VITALS,
  SAMPLE_SCENARIOS,
  type AnalysisMode,
  type AnalysisRecord,
  type ClinicalAnalysisPayload,
  type HealthVitals,
} from './types/analysis';
import { runOfflineAnalysis } from './utils/offlineAnalyzer';
import { downloadOfflineHtml } from './utils/exportOfflineHtml';
import { AnalysisView } from './components/AnalysisView';
import { HistoryView } from './components/HistoryView';

const STORAGE_KEY = 'clairmed_analysis_history_v1';

type AppView = 'analyzer' | 'history' | 'pinned';

function buildSeedRecord(): AnalysisRecord {
  const scenario = SAMPLE_SCENARIOS[0];
  return {
    id: 'seed_initial_tension',
    createdAt: new Date().toISOString(),
    symptoms: scenario.symptoms,
    vitals: { ...scenario.vitals },
    source: 'offline',
    liked: true,
    likeCount: 1,
    pinned: true,
    analysis: runOfflineAnalysis(scenario.symptoms, scenario.vitals),
  };
}

function loadInitialRecords(): AnalysisRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as AnalysisRecord[];
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return [buildSeedRecord()];
}

export default function App() {
  const [records, setRecords] = useState<AnalysisRecord[]>(() => loadInitialRecords());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<AppView>('analyzer');

  const [symptoms, setSymptoms] = useState('');
  const [vitals, setVitals] = useState<HealthVitals>({ ...EMPTY_VITALS });
  const [showVitals, setShowVitals] = useState(true);
  const [mode, setMode] = useState<AnalysisMode>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'ai'
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }, [records]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setMode('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === activeId) ?? records[0] ?? null,
    [records, activeId]
  );

  const pinnedCount = useMemo(
    () => records.filter((r) => r.pinned).length,
    [records]
  );

  const recentRecords = useMemo(() => records.slice(0, 4), [records]);

  const showTransientNotice = (text: string) => {
    setNoticeMsg(text);
    window.setTimeout(() => {
      setNoticeMsg((current) => (current === text ? null : current));
    }, 2800);
  };

  const handleVitalChange = <K extends keyof HealthVitals>(
    field: K,
    value: HealthVitals[K]
  ) => {
    setVitals((prev) => ({ ...prev, [field]: value }));
  };

  const handlePreset = (index: number) => {
    const scenario = SAMPLE_SCENARIOS[index];
    if (!scenario) return;
    setSymptoms(scenario.symptoms);
    setVitals({ ...scenario.vitals });
    setShowVitals(true);
    setErrorMsg(null);
    composerRef.current?.focus();
  };

  const commitRecord = (
    payload: ClinicalAnalysisPayload,
    source: AnalysisMode,
    inputSymptoms: string,
    inputVitals: HealthVitals
  ) => {
    const newRecord: AnalysisRecord = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      symptoms: inputSymptoms,
      vitals: { ...inputVitals },
      source,
      liked: false,
      likeCount: 0,
      pinned: false,
      analysis: payload,
    };
    setRecords((prev) => [newRecord, ...prev]);
    setActiveId(newRecord.id);
    setView('analyzer');
    window.setTimeout(() => {
      resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const runAnalysis = async (overrideMode?: AnalysisMode) => {
    const selectedMode = overrideMode ?? mode;
    const trimmed = symptoms.trim();
    if (trimmed.length < 5) {
      setErrorMsg('Please describe your symptoms or health data (at least 5 characters) before analyzing.');
      composerRef.current?.focus();
      return;
    }

    setErrorMsg(null);

    if (selectedMode === 'offline') {
      const payload = runOfflineAnalysis(trimmed, vitals);
      commitRecord(payload, 'offline', trimmed, vitals);
      showTransientNotice('Offline analysis saved to history.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms: trimmed, vitals }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        analysis?: ClinicalAnalysisPayload;
        error?: string;
      };

      if (!response.ok || !data.analysis) {
        setErrorMsg(
          data.error ||
            'Unable to reach the AI analysis service right now. You can retry or switch to Offline Reference mode.'
        );
        return;
      }

      commitRecord(data.analysis, 'ai', trimmed, vitals);
      showTransientNotice('AI analysis saved to history.');
    } catch {
      setErrorMsg(
        'Network connection failed while contacting the AI service. Check your connection or switch to Offline Reference mode.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  const handleToggleLike = (id: string) => {
    setRecords((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextLiked = !item.liked;
        return {
          ...item,
          liked: nextLiked,
          likeCount: Math.max(0, item.likeCount + (nextLiked ? 1 : -1)),
        };
      })
    );
  };

  const handleTogglePin = (id: string) => {
    setRecords((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, pinned: !item.pinned } : item
      )
    );
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleClearAll = () => {
    setRecords([]);
    setActiveId(null);
    showTransientNotice('Analysis history cleared.');
  };

  const handleOpenRecord = (id: string) => {
    setActiveId(id);
    setView('analyzer');
    window.setTimeout(() => {
      resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleNewAnalysis = () => {
    setSymptoms('');
    setVitals({ ...EMPTY_VITALS });
    setErrorMsg(null);
    setView('analyzer');
    window.setTimeout(() => composerRef.current?.focus(), 40);
  };

  const handleExportHtml = () => {
    downloadOfflineHtml(records);
    showTransientNotice('Downloaded standalone clairmed-offline.html');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar: 3 clean zones separated by gap-8 */}
      <header className="bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setView('analyzer')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            ClairMed
          </button>

          {/* Zone 2: 4 single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setView('analyzer')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'analyzer'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Analyzer
            </button>
            <button
              type="button"
              onClick={() => setView('history')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'history'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              History ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setView('pinned')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'pinned'
                  ? 'border-teal-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Pinned ({pinnedCount})
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="border-b-2 border-transparent py-1 transition-colors hover:border-slate-300 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Export HTML
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={handleNewAnalysis}
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            New Analysis
          </button>
        </div>

        {/* Horizontal divider directly below header */}
        <div className="border-b border-slate-200" role="separator" />
      </header>

      {/* Compact mobile navigation */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-b border-slate-200 bg-white px-6 py-2.5 text-xs font-medium text-slate-600 no-print"
      >
        <button
          type="button"
          onClick={() => setView('analyzer')}
          className={`whitespace-nowrap shrink-0 ${
            view === 'analyzer' ? 'font-semibold text-teal-700' : ''
          }`}
        >
          Analyzer
        </button>
        <button
          type="button"
          onClick={() => setView('history')}
          className={`whitespace-nowrap shrink-0 ${
            view === 'history' ? 'font-semibold text-teal-700' : ''
          }`}
        >
          History ({records.length})
        </button>
        <button
          type="button"
          onClick={() => setView('pinned')}
          className={`whitespace-nowrap shrink-0 ${
            view === 'pinned' ? 'font-semibold text-teal-700' : ''
          }`}
        >
          Pinned ({pinnedCount})
        </button>
        <button
          type="button"
          onClick={handleExportHtml}
          className="whitespace-nowrap shrink-0"
        >
          Export HTML
        </button>
      </nav>

      <main className="mx-auto max-w-6xl px-6 py-8 pb-20">
        {noticeMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900 no-print"
          >
            {noticeMsg}
          </div>
        )}

        {view === 'analyzer' ? (
          <div className="space-y-10">
            {/* Symptom & Health Data Composer */}
            <section aria-label="Health data input" className="no-print">
              <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8">
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                      Clinical Symptom & Health Review
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600">
                      Describe symptoms, duration, medications, or vitals to view potential negative risks alongside positive recommendations.
                    </p>
                  </div>
                  <p className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                    Saved locally · Offline ready
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label
                      htmlFor="symptoms-textarea"
                      className="sr-only"
                    >
                      Describe symptoms or health data
                    </label>
                    <textarea
                      ref={composerRef}
                      id="symptoms-textarea"
                      value={symptoms}
                      onChange={(e) => {
                        setSymptoms(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Describe symptoms, when they started, severity, medications, or recent lab notes..."
                      rows={4}
                      className="w-full resize-y rounded-lg border border-slate-200 bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />

                    {/* Interactive Preset Scenarios */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500">Examples:</span>
                      {SAMPLE_SCENARIOS.map((preset, idx) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handlePreset(idx)}
                          className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-900 whitespace-nowrap shrink-0"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional Vitals Row */}
                  <div className="border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setShowVitals((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
                    >
                      <span>Optional Vitals & Context</span>
                      {showVitals ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>

                    {showVitals && (
                      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                        <div>
                          <label
                            htmlFor="vital-age"
                            className="mb-1 block text-xs font-medium text-slate-600"
                          >
                            Age
                          </label>
                          <input
                            id="vital-age"
                            type="text"
                            inputMode="numeric"
                            value={vitals.age}
                            onChange={(e) => handleVitalChange('age', e.target.value)}
                            placeholder="34"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="vital-duration"
                            className="mb-1 block text-xs font-medium text-slate-600"
                          >
                            Duration
                          </label>
                          <input
                            id="vital-duration"
                            type="text"
                            value={vitals.duration}
                            onChange={(e) => handleVitalChange('duration', e.target.value)}
                            placeholder="2 days"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="vital-temp"
                            className="mb-1 block text-xs font-medium text-slate-600"
                          >
                            Temp (°{vitals.temperatureUnit})
                          </label>
                          <div className="flex">
                            <input
                              id="vital-temp"
                              type="text"
                              inputMode="decimal"
                              value={vitals.temperature}
                              onChange={(e) =>
                                handleVitalChange('temperature', e.target.value)
                              }
                              placeholder={vitals.temperatureUnit === 'F' ? '98.6' : '37.0'}
                              className="w-full min-w-0 rounded-l-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleVitalChange(
                                  'temperatureUnit',
                                  vitals.temperatureUnit === 'F' ? 'C' : 'F'
                                )
                              }
                              title="Toggle Fahrenheit / Celsius"
                              className="rounded-r-lg border border-l-0 border-slate-200 bg-slate-50 px-2.5 font-mono text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            >
                              {vitals.temperatureUnit}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="vital-bp"
                            className="mb-1 block text-xs font-medium text-slate-600"
                          >
                            Blood Pressure
                          </label>
                          <input
                            id="vital-bp"
                            type="text"
                            value={vitals.bloodPressure}
                            onChange={(e) =>
                              handleVitalChange('bloodPressure', e.target.value)
                            }
                            placeholder="120/80"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="vital-hr"
                            className="mb-1 block text-xs font-medium text-slate-600"
                          >
                            Heart Rate (bpm)
                          </label>
                          <input
                            id="vital-hr"
                            type="text"
                            inputMode="numeric"
                            value={vitals.heartRate}
                            onChange={(e) =>
                              handleVitalChange('heartRate', e.target.value)
                            }
                            placeholder="72"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="vital-spo2"
                            className="mb-1 block text-xs font-medium text-slate-600"
                          >
                            SpO₂ (%)
                          </label>
                          <input
                            id="vital-spo2"
                            type="text"
                            inputMode="numeric"
                            value={vitals.spo2}
                            onChange={(e) => handleVitalChange('spo2', e.target.value)}
                            placeholder="98"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Error Banner with transparent Offline Option */}
                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex flex-col gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                          aria-hidden="true"
                        />
                        <span>{errorMsg}</span>
                      </div>
                      {mode === 'ai' && symptoms.trim().length >= 5 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('offline');
                            void runAnalysis('offline');
                          }}
                          className="rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-100 whitespace-nowrap shrink-0"
                        >
                          Use Offline Reference
                        </button>
                      )}
                    </div>
                  )}

                  {/* Submit Toolbar */}
                  <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                      <div
                        role="group"
                        aria-label="Analysis engine mode"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                      >
                        <button
                          type="button"
                          onClick={() => setMode('ai')}
                          disabled={!isOnline}
                          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                            mode === 'ai'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          AI Analysis
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode('offline')}
                          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            mode === 'offline'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Offline Reference
                        </button>
                      </div>
                      {!isOnline && (
                        <span className="text-xs font-medium text-amber-700">
                          You are offline — using local reference analyzer
                        </span>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isAnalyzing}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                      {isAnalyzing && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      <span>
                        {isAnalyzing
                          ? 'Analyzing...'
                          : mode === 'ai'
                          ? 'Analyze Health Data'
                          : 'Run Offline Analysis'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            </section>

            {/* Two-Column Results Stage */}
            <div ref={resultAnchorRef} className="scroll-mt-6">
              {activeRecord ? (
                <AnalysisView
                  record={activeRecord}
                  onToggleLike={handleToggleLike}
                  onTogglePin={handleTogglePin}
                  onExportHtml={handleExportHtml}
                />
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No active analysis selected
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Enter your symptoms or choose an example above to generate a two-column review.
                  </p>
                </div>
              )}
            </div>

            {/* Recent History & Pinned Strip */}
            {recentRecords.length > 0 && (
              <section
                aria-label="Recent saved analyses"
                className="border-t border-slate-200 pt-8 no-print"
              >
                <div className="mb-4 flex items-center justify-between gap-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent History Log
                  </h2>
                  <button
                    type="button"
                    onClick={() => setView('history')}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap shrink-0"
                  >
                    View all ({records.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {recentRecords.map((item) => {
                    const isCurrent = item.id === activeRecord?.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start justify-between gap-4 rounded-xl border bg-white px-4 py-3.5 transition-colors ${
                          isCurrent
                            ? 'border-teal-300 ring-1 ring-teal-100'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenRecord(item.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                            <span className="font-mono tabular-nums">
                              {new Date(item.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.source === 'ai' ? 'AI' : 'Offline'}
                            </span>
                            {item.pinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-teal-700">Pinned</span>
                              </>
                            )}
                          </div>
                          <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                            {item.analysis.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {item.symptoms}
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(item.id)}
                            aria-label={item.liked ? 'Unlike' : 'Like'}
                            className={`rounded-md p-1.5 transition-colors ${
                              item.liked
                                ? 'text-rose-700 hover:bg-rose-50'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            }`}
                          >
                            <Heart
                              className="h-3.5 w-3.5"
                              fill={item.liked ? 'currentColor' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePin(item.id)}
                            aria-label={item.pinned ? 'Unpin' : 'Pin'}
                            className={`rounded-md p-1.5 transition-colors ${
                              item.pinned
                                ? 'text-teal-700 hover:bg-teal-50'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            }`}
                          >
                            <Pin
                              className="h-3.5 w-3.5"
                              fill={item.pinned ? 'currentColor' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : (
          <HistoryView
            records={records}
            initialFilter={view === 'pinned' ? 'pinned' : 'all'}
            activeId={activeRecord?.id ?? null}
            onOpenRecord={handleOpenRecord}
            onToggleLike={handleToggleLike}
            onTogglePin={handleTogglePin}
            onDeleteRecord={handleDeleteRecord}
            onClearAll={handleClearAll}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white no-print">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Educational health reference only — not a medical diagnosis or substitute for professional clinical care.
          </p>
          <button
            type="button"
            onClick={handleExportHtml}
            className="self-start font-medium text-slate-700 underline underline-offset-2 hover:text-teal-700 sm:self-auto whitespace-nowrap shrink-0"
          >
            Download standalone offline HTML
          </button>
        </div>
      </footer>
    </div>
  );
}
