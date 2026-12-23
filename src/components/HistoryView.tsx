import React, { useMemo, useState } from 'react';
import { Heart, Pin, Search, Trash2 } from 'lucide-react';
import type { AnalysisRecord, UrgencyLevel } from '../types/analysis';

type HistoryFilter = 'all' | 'pinned' | 'liked';

interface HistoryViewProps {
  records: AnalysisRecord[];
  initialFilter: HistoryFilter;
  activeId: string | null;
  onOpenRecord: (id: string) => void;
  onToggleLike: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
}

const URGENCY_LABEL: Record<UrgencyLevel, string> = {
  routine: 'Routine care',
  monitor: 'Monitor closely',
  prompt: 'Prompt follow-up',
  urgent: 'Urgent attention',
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  initialFilter,
  activeId,
  onOpenRecord,
  onToggleLike,
  onTogglePin,
  onDeleteRecord,
  onClearAll,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>(initialFilter);
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  React.useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const counts = useMemo(() => {
    return {
      all: records.length,
      pinned: records.filter((r) => r.pinned).length,
      liked: records.filter((r) => r.liked).length,
    };
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((record) => {
      if (filter === 'pinned' && !record.pinned) return false;
      if (filter === 'liked' && !record.liked) return false;
      if (!q) return true;
      return (
        record.analysis.title.toLowerCase().includes(q) ||
        record.symptoms.toLowerCase().includes(q) ||
        record.analysis.overview.toLowerCase().includes(q)
      );
    });
  }, [records, filter, query]);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setConfirmClear(false);
    onClearAll();
  };

  return (
    <section aria-label="Analysis history and pinned records" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {filter === 'pinned'
              ? 'Pinned Analyses'
              : filter === 'liked'
              ? 'Liked Analyses'
              : 'Analysis History'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            All saved entries remain stored privately in this browser for offline access.
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={handleClearClick}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 ${
              confirmClear
                ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{confirmClear ? 'Confirm Clear All' : 'Clear History'}</span>
          </button>
        )}
      </div>

      {/* Interactive Search & Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pinned', label: `Pinned (${counts.pinned})` },
              { key: 'liked', label: `Liked (${counts.liked})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search symptoms or title..."
            aria-label="Search saved analyses"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
        </div>
      </div>

      {/* Saved Records List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            {records.length === 0
              ? 'No saved analyses yet.'
              : filter === 'pinned'
              ? 'No pinned results yet.'
              : filter === 'liked'
              ? 'No liked results yet.'
              : 'No analyses match your search.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {records.length === 0
              ? 'Run an analysis from the Analyzer view to automatically log it here.'
              : 'Try adjusting your search or filter selection.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((record) => {
            const isSelected = record.id === activeId;
            return (
              <div
                key={record.id}
                className={`flex flex-col gap-4 rounded-xl border bg-white p-5 transition-colors sm:flex-row sm:items-start sm:justify-between ${
                  isSelected
                    ? 'border-teal-300 ring-1 ring-teal-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onOpenRecord(record.id)}
                  className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      {new Date(record.createdAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{URGENCY_LABEL[record.analysis.urgency]}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {record.source === 'ai' ? 'AI Analysis' : 'Offline Reference'}
                    </span>
                    {record.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-teal-700">Pinned</span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                    {record.analysis.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                    {record.symptoms}
                  </p>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleLike(record.id)}
                    aria-label={record.liked ? 'Unlike analysis' : 'Like analysis'}
                    aria-pressed={record.liked}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      record.liked
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Heart
                      className="h-3.5 w-3.5"
                      fill={record.liked ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    <span className="font-mono tabular-nums">{record.likeCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTogglePin(record.id)}
                    aria-label={record.pinned ? 'Unpin analysis' : 'Pin analysis'}
                    aria-pressed={record.pinned}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      record.pinned
                        ? 'border-teal-200 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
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
                    onClick={() => onDeleteRecord(record.id)}
                    aria-label="Delete analysis"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
