import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Pause,
  Play,
  Settings2,
  Timer,
} from 'lucide-react';
import { SprintConfig } from '../types/agile';

interface SprintCountdownWidgetProps {
  sprint: SprintConfig;
  onOpenSettings?: () => void;
  compact?: boolean;
}

type CountdownMode = 'auto' | 'calendar' | 'pace';

interface TimeBreakdown {
  totalMs: number;
  absMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function parseLocalDate(dateStr: string, endOfDay: boolean): Date | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    return endOfDay
      ? new Date(year, month, day, 23, 59, 59, 999)
      : new Date(year, month, day, 0, 0, 0, 0);
  }
  const fallback = new Date(dateStr);
  if (Number.isNaN(fallback.getTime())) return null;
  if (endOfDay) {
    fallback.setHours(23, 59, 59, 999);
  } else {
    fallback.setHours(0, 0, 0, 0);
  }
  return fallback;
}

function breakdownMs(diffMs: number): TimeBreakdown {
  const isPast = diffMs < 0;
  const absMs = Math.abs(diffMs);
  const totalSec = Math.floor(absMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { totalMs: diffMs, absMs, days, hours, minutes, seconds, isPast };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const SprintCountdownWidget: React.FC<SprintCountdownWidgetProps> = ({
  sprint,
  onOpenSettings,
  compact = false,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [mode, setMode] = useState<CountdownMode>('auto');
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Tick every second while not paused
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!popoverOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [popoverOpen]);

  const parsedStart = useMemo(
    () => parseLocalDate(sprint.startDate, false),
    [sprint.startDate]
  );
  const parsedEnd = useMemo(
    () => parseLocalDate(sprint.endDate, true),
    [sprint.endDate]
  );

  const calendarEnded = parsedEnd ? nowMs > parsedEnd.getTime() : false;

  const effectiveMode: 'calendar' | 'pace' =
    mode === 'auto' ? (calendarEnded ? 'pace' : 'calendar') : mode;

  // Calendar-based breakdown (real wall-clock time to sprint.endDate 23:59:59)
  const calendarInfo = useMemo(() => {
    if (!parsedEnd) return null;
    const diffMs = parsedEnd.getTime() - nowMs;
    const time = breakdownMs(diffMs);
    let progressPct = 0;
    if (parsedStart && parsedEnd.getTime() > parsedStart.getTime()) {
      const span = parsedEnd.getTime() - parsedStart.getTime();
      const elapsed = nowMs - parsedStart.getTime();
      progressPct = Math.max(0, Math.min(100, Math.round((elapsed / span) * 100)));
    }
    return { time, progressPct };
  }, [parsedStart, parsedEnd, nowMs]);

  // Pace-based breakdown (remaining sprint days from currentDay/durationDays, ticking to end of current day)
  const paceInfo = useMemo(() => {
    const duration = Math.max(1, sprint.durationDays || 10);
    const currentDay = Math.max(1, Math.min(duration, sprint.currentDay || 1));
    const endOfToday = new Date(nowMs);
    endOfToday.setHours(23, 59, 59, 999);
    const remainingMsToday = Math.max(0, endOfToday.getTime() - nowMs);
    const fullDaysAfterToday = Math.max(0, duration - currentDay);
    const remainingMs = fullDaysAfterToday * 86400_000 + remainingMsToday;
    const totalMs = duration * 86400_000;
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    const progressPct = Math.max(
      0,
      Math.min(100, Math.round((elapsedMs / totalMs) * 100))
    );
    return {
      time: breakdownMs(remainingMs),
      progressPct,
      duration,
      currentDay,
      daysLeftAfterToday: fullDaysAfterToday,
    };
  }, [sprint.durationDays, sprint.currentDay, nowMs]);

  const activeTime =
    effectiveMode === 'calendar' && calendarInfo
      ? calendarInfo.time
      : paceInfo.time;
  const activeProgressPct =
    effectiveMode === 'calendar' && calendarInfo
      ? calendarInfo.progressPct
      : paceInfo.progressPct;

  // Urgency tone
  const tone = useMemo(() => {
    if (activeTime.isPast) {
      return {
        wrap: 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100/80',
        dot: 'bg-rose-500',
        bar: 'bg-rose-500',
        icon: 'text-rose-600',
        label: 'Overdue',
      };
    }
    if (activeTime.days < 1) {
      return {
        wrap: 'bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100/80',
        dot: 'bg-rose-500',
        bar: 'bg-rose-500',
        icon: 'text-rose-600',
        label: 'Final day',
      };
    }
    if (activeTime.days < 3) {
      return {
        wrap: 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100/80',
        dot: 'bg-amber-500',
        bar: 'bg-amber-500',
        icon: 'text-amber-600',
        label: 'Ending soon',
      };
    }
    return {
      wrap: 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100/80',
      dot: 'bg-emerald-500',
      bar: 'bg-emerald-600',
      icon: 'text-emerald-700',
      label: 'On track',
    };
  }, [activeTime.isPast, activeTime.days]);

  const formattedCompact = activeTime.isPast
    ? `-${activeTime.days}d ${pad2(activeTime.hours)}h`
    : `${activeTime.days}d ${pad2(activeTime.hours)}:${pad2(activeTime.minutes)}:${pad2(activeTime.seconds)}`;

  const tooltip =
    effectiveMode === 'calendar'
      ? activeTime.isPast
        ? `Sprint ended on ${sprint.endDate}. Click for details.`
        : `Time remaining until ${sprint.endDate}. Click for details.`
      : `Sprint day ${paceInfo.currentDay} of ${paceInfo.duration} live pace countdown${
          calendarEnded ? ` (calendar end ${sprint.endDate} passed)` : ''
        }. Click for details.`;

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => setPopoverOpen((v) => !v)}
        title={tooltip}
        aria-expanded={popoverOpen}
        aria-label={`Sprint time remaining: ${formattedCompact}`}
        className={`group relative inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono tabular-nums overflow-hidden transition-colors whitespace-nowrap ${tone.wrap}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${tone.dot} ${
            paused ? 'opacity-40' : 'animate-pulse'
          }`}
          aria-hidden="true"
        />
        <Timer className={`w-3 h-3 shrink-0 ${tone.icon}`} />
        <span className="font-semibold tracking-tight">{formattedCompact}</span>
        {!compact && (
          <span className="hidden xl:inline text-[10px] font-sans font-medium opacity-75">
            {activeTime.isPast ? 'overdue' : 'left'}
          </span>
        )}
        {/* Thin progress underline */}
        <span
          className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/5"
          aria-hidden="true"
        >
          <span
            className={`block h-full transition-all duration-700 ${tone.bar}`}
            style={{ width: `${activeProgressPct}%` }}
          />
        </span>
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Sprint countdown details"
          className="absolute left-0 top-full mt-1.5 w-72 z-50 bg-white border border-slate-200 rounded-lg shadow-xl p-3 text-slate-800 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Clock className={`w-3.5 h-3.5 ${tone.icon}`} />
                <span className="text-xs font-semibold text-slate-900">
                  Sprint Countdown
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {sprint.title || 'Active Sprint'}
              </p>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border ${tone.wrap}`}
            >
              {tone.label}
            </span>
          </div>

          {/* Segmented live clock */}
          <div className="grid grid-cols-4 gap-1.5 bg-slate-50 border border-slate-200 rounded-md p-2 text-center font-mono tabular-nums">
            {[
              { label: 'DAYS', value: String(activeTime.days) },
              { label: 'HRS', value: pad2(activeTime.hours) },
              { label: 'MIN', value: pad2(activeTime.minutes) },
              { label: 'SEC', value: pad2(activeTime.seconds) },
            ].map((cell) => (
              <div
                key={cell.label}
                className="bg-white border border-slate-200/80 rounded py-1.5"
              >
                <div className="text-sm font-bold text-slate-900 leading-none">
                  {activeTime.isPast && cell.label === 'DAYS'
                    ? `-${cell.value}`
                    : cell.value}
                </div>
                <div className="text-[9px] font-sans font-semibold text-slate-400 tracking-wider mt-1">
                  {cell.label}
                </div>
              </div>
            ))}
          </div>

          {/* Elapsed progress bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">
                {effectiveMode === 'calendar'
                  ? 'Calendar elapsed'
                  : `Day ${paceInfo.currentDay} of ${paceInfo.duration}`}
              </span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {activeProgressPct}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${tone.bar}`}
                style={{ width: `${activeProgressPct}%` }}
              />
            </div>
          </div>

          {/* Notice if calendar end date has passed */}
          {calendarEnded && (
            <div className="flex items-start gap-1.5 rounded-md bg-amber-50 border border-amber-200 px-2 py-1.5 text-[10.5px] leading-snug text-amber-900">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Configured end date ({sprint.endDate}) has passed.{' '}
                {effectiveMode === 'pace'
                  ? 'Showing live sprint-day pace countdown.'
                  : 'Showing elapsed time since end date.'}
              </span>
            </div>
          )}

          {/* Mode toggle */}
          <div className="flex items-center justify-between gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Calendar className="w-3 h-3" />
              {sprint.startDate}–{sprint.endDate}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10.5px] font-medium">
            <button
              type="button"
              onClick={() => setMode('pace')}
              className={`py-1 px-2 rounded transition-colors ${
                effectiveMode === 'pace'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Day Pace ({paceInfo.currentDay}/{paceInfo.duration})
            </button>
            <button
              type="button"
              onClick={() => setMode('calendar')}
              className={`py-1 px-2 rounded transition-colors ${
                effectiveMode === 'calendar'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              End Date
            </button>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setPaused((prev) => {
                  const next = !prev;
                  if (!next) setNowMs(Date.now());
                  return next;
                });
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {paused ? (
                <>
                  <Play className="w-3 h-3 text-emerald-600" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-slate-500" />
                  Pause
                </>
              )}
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenSettings();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 transition-colors"
              >
                <Settings2 className="w-3 h-3" />
                Edit Sprint Dates
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
