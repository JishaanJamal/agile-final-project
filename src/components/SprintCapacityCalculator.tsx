import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { AVATAR_ASSET_PATH, DEFAULT_HISTORICAL_SPRINTS } from '../data/defaultProject';
import { ProjectState, WorkspaceView } from '../types/agile';
import {
  appendAuditEvent,
  neutralizeCsvCell,
  safeJsonParse,
  sanitizeFilename,
  sanitizePlainText,
} from '../utils/security';

export interface CapacityMember {
  id: string;
  name: string;
  role: string;
  hoursPerDay: number;
  vacationDays: number;
  vacationNote: string;
  holidayExempt: boolean;
  personalMeetingHrs: number;
  focusPct: number; // 10..100
}

export interface SprintHoliday {
  id: string;
  name: string;
  date: string;
  days: 0.5 | 1;
}

export type MeetingFrequency = 'once' | 'daily' | 'weekly';

export interface SprintMeeting {
  id: string;
  name: string;
  hours: number;
  frequency: MeetingFrequency;
  enabled: boolean;
}

interface CapacityCalculatorState {
  durationDaysOverride: number | null;
  hoursPerPoint: number;
  bufferPct: number; // 0..40
  members: CapacityMember[];
  holidays: SprintHoliday[];
  meetings: SprintMeeting[];
}

const LEGACY_CAPACITY_KEY = 'agile-sprint-capacity-v1';
const CALCULATOR_STORAGE_KEY = 'agile-sprint-capacity-calc-v1';

const DEFAULT_MEMBERS: CapacityMember[] = [
  {
    id: 'cap-1',
    name: 'Jamal Ahmed',
    role: 'Lead / Product & Engineering',
    hoursPerDay: 7,
    vacationDays: 0,
    vacationNote: '',
    holidayExempt: false,
    personalMeetingHrs: 2,
    focusPct: 85,
  },
  {
    id: 'cap-2',
    name: 'API Engineer',
    role: 'Backend & Persistence',
    hoursPerDay: 7,
    vacationDays: 1,
    vacationNote: 'Planned PTO',
    holidayExempt: false,
    personalMeetingHrs: 1.5,
    focusPct: 80,
  },
  {
    id: 'cap-3',
    name: 'QA Specialist',
    role: 'Verification & Automation',
    hoursPerDay: 6.5,
    vacationDays: 0.5,
    vacationNote: 'Half-day appointment',
    holidayExempt: false,
    personalMeetingHrs: 1,
    focusPct: 80,
  },
  {
    id: 'cap-4',
    name: 'Frontend Engineer',
    role: 'UI & Accessibility',
    hoursPerDay: 7,
    vacationDays: 0,
    vacationNote: '',
    holidayExempt: false,
    personalMeetingHrs: 1.5,
    focusPct: 85,
  },
];

const DEFAULT_HOLIDAYS: SprintHoliday[] = [
  {
    id: 'hol-1',
    name: 'Team Recharge / Public Holiday',
    date: '',
    days: 1,
  },
];

const DEFAULT_MEETINGS: SprintMeeting[] = [
  { id: 'mtg-standup', name: 'Daily Standup', hours: 0.25, frequency: 'daily', enabled: true },
  { id: 'mtg-planning', name: 'Sprint Planning', hours: 2, frequency: 'once', enabled: true },
  { id: 'mtg-refinement', name: 'Backlog Refinement', hours: 1.5, frequency: 'once', enabled: true },
  { id: 'mtg-review', name: 'Sprint Review / Demo', hours: 1, frequency: 'once', enabled: true },
  { id: 'mtg-retro', name: 'Sprint Retrospective', hours: 1, frequency: 'once', enabled: true },
];

function createDefaultState(): CapacityCalculatorState {
  return {
    durationDaysOverride: null,
    hoursPerPoint: 3.5,
    bufferPct: 10,
    members: DEFAULT_MEMBERS.map((m) => ({ ...m })),
    holidays: DEFAULT_HOLIDAYS.map((h) => ({ ...h })),
    meetings: DEFAULT_MEETINGS.map((m) => ({ ...m })),
  };
}

function loadInitialState(): CapacityCalculatorState {
  try {
    const saved = localStorage.getItem(CALCULATOR_STORAGE_KEY);
    if (saved) {
      const parsed = safeJsonParse<Partial<CapacityCalculatorState>>(saved, {});
      if (Array.isArray(parsed.members) && parsed.members.length > 0) {
        return {
          durationDaysOverride:
            typeof parsed.durationDaysOverride === 'number' && parsed.durationDaysOverride >= 1
              ? Math.min(30, parsed.durationDaysOverride)
              : null,
          hoursPerPoint:
            typeof parsed.hoursPerPoint === 'number' && parsed.hoursPerPoint >= 0.5
              ? Math.min(20, parsed.hoursPerPoint)
              : 3.5,
          bufferPct:
            typeof parsed.bufferPct === 'number' && parsed.bufferPct >= 0
              ? Math.min(40, parsed.bufferPct)
              : 10,
          members: parsed.members.map((m, idx) => ({
            id: typeof m.id === 'string' && m.id ? m.id : `cap-mig-${idx}`,
            name: sanitizePlainText(String(m.name ?? 'Team Member'), 40),
            role: sanitizePlainText(String(m.role ?? 'Developer'), 48),
            hoursPerDay: clampNumber(Number(m.hoursPerDay ?? 7), 0, 12),
            vacationDays: clampNumber(Number(m.vacationDays ?? 0), 0, 30),
            vacationNote: sanitizePlainText(String(m.vacationNote ?? ''), 60),
            holidayExempt: Boolean(m.holidayExempt),
            personalMeetingHrs: clampNumber(Number(m.personalMeetingHrs ?? 0), 0, 40),
            focusPct: clampNumber(Number(m.focusPct ?? 85), 10, 100),
          })),
          holidays: Array.isArray(parsed.holidays)
            ? parsed.holidays.map((h, idx) => ({
                id: typeof h.id === 'string' && h.id ? h.id : `hol-mig-${idx}`,
                name: sanitizePlainText(String(h.name ?? 'Holiday'), 50),
                date: sanitizePlainText(String(h.date ?? ''), 20),
                days: h.days === 0.5 ? 0.5 : 1,
              }))
            : DEFAULT_HOLIDAYS.map((h) => ({ ...h })),
          meetings: Array.isArray(parsed.meetings)
            ? parsed.meetings.map((mt, idx) => ({
                id: typeof mt.id === 'string' && mt.id ? mt.id : `mtg-mig-${idx}`,
                name: sanitizePlainText(String(mt.name ?? 'Meeting'), 50),
                hours: clampNumber(Number(mt.hours ?? 1), 0.25, 16),
                frequency:
                  mt.frequency === 'daily' || mt.frequency === 'weekly'
                    ? mt.frequency
                    : 'once',
                enabled: mt.enabled !== false,
              }))
            : DEFAULT_MEETINGS.map((m) => ({ ...m })),
        };
      }
    }

    // Migrate legacy member list from agile-sprint-capacity-v1 if present
    const legacyRaw = localStorage.getItem(LEGACY_CAPACITY_KEY);
    if (legacyRaw) {
      const legacyMembers = safeJsonParse<
        Array<{
          id?: string;
          name?: string;
          role?: string;
          hoursPerDay?: number;
          leaveDays?: number;
          focusPct?: number;
        }>
      >(legacyRaw, []);
      if (Array.isArray(legacyMembers) && legacyMembers.length > 0) {
        const base = createDefaultState();
        base.members = legacyMembers.map((lm, idx) => ({
          id: typeof lm.id === 'string' && lm.id ? lm.id : `cap-leg-${idx}`,
          name: sanitizePlainText(String(lm.name ?? 'Team Member'), 40),
          role: sanitizePlainText(String(lm.role ?? 'Developer'), 48),
          hoursPerDay: clampNumber(Number(lm.hoursPerDay ?? 7), 0, 12),
          vacationDays: clampNumber(Number(lm.leaveDays ?? 0), 0, 30),
          vacationNote: '',
          holidayExempt: false,
          personalMeetingHrs: 1.5,
          focusPct: clampNumber(Number(lm.focusPct ?? 85), 10, 100),
        }));
        return base;
      }
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultState();
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name.slice(0, 2) || 'TM').toUpperCase();
}

export interface SprintCapacityCalculatorProps {
  project: ProjectState;
  committedSprintPoints?: number;
  variant?: 'standalone' | 'embedded';
  onNavigateView?: (view: WorkspaceView) => void;
}

export const SprintCapacityCalculator: React.FC<SprintCapacityCalculatorProps> = ({
  project,
  committedSprintPoints,
  variant = 'embedded',
  onNavigateView,
}) => {
  const [state, setState] = useState<CapacityCalculatorState>(loadInitialState);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Add member form state
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Developer');

  // Add holiday form state
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [newHolidayDays, setNewHolidayDays] = useState<0.5 | 1>(1);

  // Add meeting form state
  const [newMeetingName, setNewMeetingName] = useState('');
  const [newMeetingHours, setNewMeetingHours] = useState(1);
  const [newMeetingFreq, setNewMeetingFreq] = useState<MeetingFrequency>('once');

  useEffect(() => {
    try {
      localStorage.setItem(CALCULATOR_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const effectiveCommittedPts = useMemo(() => {
    if (typeof committedSprintPoints === 'number') return committedSprintPoints;
    const sprintStories = project.stories.filter(
      (s) => s.sprint === project.sprint.title
    );
    const scope = sprintStories.length > 0 ? sprintStories : project.stories;
    return scope.reduce((sum, s) => sum + (s.estimate ?? 0), 0);
  }, [committedSprintPoints, project.stories, project.sprint.title]);

  const avgHistoricalVelocity = useMemo(() => {
    const history = project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;
    if (history.length === 0) return 0;
    const total = history.reduce((sum, h) => sum + h.completedPoints, 0);
    return Math.round(total / history.length);
  }, [project.historicalSprints]);

  const sprintDays = Math.max(
    1,
    state.durationDaysOverride ?? (project.sprint.durationDays || 10)
  );
  const sprintWeeks = Math.max(1, Math.round((sprintDays / 5) * 10) / 10);

  const calc = useMemo(() => {
    const totalHolidayDays = round1(
      state.holidays.reduce((sum, h) => sum + h.days, 0)
    );
    const activeMeetings = state.meetings.filter((m) => m.enabled);

    const rows = state.members.map((m) => {
      const holidayDaysApplied = m.holidayExempt ? 0 : Math.min(sprintDays, totalHolidayDays);
      const vacationDaysApplied = Math.min(
        Math.max(0, sprintDays - holidayDaysApplied),
        Math.max(0, m.vacationDays)
      );
      const workingDays = Math.max(0, sprintDays - holidayDaysApplied - vacationDaysApplied);

      const grossHours = round1(sprintDays * m.hoursPerDay);
      const holidayHours = round1(holidayDaysApplied * m.hoursPerDay);
      const vacationHours = round1(vacationDaysApplied * m.hoursPerDay);

      // Shared ceremonies: daily meetings only occur on days member is present
      const sharedMeetingHours = round1(
        activeMeetings.reduce((sum, mt) => {
          if (mt.frequency === 'daily') return sum + mt.hours * workingDays;
          if (mt.frequency === 'weekly') return sum + mt.hours * Math.ceil(sprintDays / 5);
          return sum + mt.hours;
        }, 0)
      );
      const totalMeetingHours = round1(sharedMeetingHours + Math.max(0, m.personalMeetingHrs));

      const afterTimeOffAndMeetings = Math.max(
        0,
        grossHours - holidayHours - vacationHours - totalMeetingHours
      );

      // Apply focus factor & unplanned buffer cleanly
      const afterFocus = afterTimeOffAndMeetings * (clampNumber(m.focusPct, 10, 100) / 100);
      const focusOverheadHours = round1(Math.max(0, afterTimeOffAndMeetings - afterFocus));

      const bufferHours = round1(afterFocus * (clampNumber(state.bufferPct, 0, 40) / 100));
      const netHours = round1(Math.max(0, afterFocus - bufferHours));
      const estPoints = round1(netHours / Math.max(0.5, state.hoursPerPoint));

      return {
        ...m,
        holidayDaysApplied,
        vacationDaysApplied,
        workingDays,
        grossHours,
        holidayHours,
        vacationHours,
        sharedMeetingHours,
        totalMeetingHours,
        focusOverheadHours,
        bufferHours,
        netHours,
        estPoints,
      };
    });

    const totalGrossHours = round1(rows.reduce((s, r) => s + r.grossHours, 0));
    const totalHolidayHours = round1(rows.reduce((s, r) => s + r.holidayHours, 0));
    const totalVacationHours = round1(rows.reduce((s, r) => s + r.vacationHours, 0));
    const totalMeetingHours = round1(rows.reduce((s, r) => s + r.totalMeetingHours, 0));
    const totalOverheadHours = round1(
      rows.reduce((s, r) => s + r.focusOverheadHours + r.bufferHours, 0)
    );
    const totalNetHours = round1(rows.reduce((s, r) => s + r.netHours, 0));
    const totalCapacityPts = Math.round(totalNetHours / Math.max(0.5, state.hoursPerPoint));
    const totalWorkingDays = round1(rows.reduce((s, r) => s + r.workingDays, 0));
    const totalTimeOffDays = round1(
      rows.reduce((s, r) => s + r.holidayDaysApplied + r.vacationDaysApplied, 0)
    );

    const utilizationPct =
      totalCapacityPts > 0
        ? Math.round((effectiveCommittedPts / totalCapacityPts) * 100)
        : 0;
    const ptsDelta = totalCapacityPts - effectiveCommittedPts;
    const status =
      utilizationPct > 105
        ? 'Overcommitted'
        : utilizationPct >= 75
          ? 'Optimal Fit'
          : 'Buffer Available';

    const pct = (part: number) =>
      totalGrossHours > 0 ? Math.max(0, Math.round((part / totalGrossHours) * 1000) / 10) : 0;

    return {
      rows,
      totalHolidayDays,
      totalGrossHours,
      totalHolidayHours,
      totalVacationHours,
      totalMeetingHours,
      totalOverheadHours,
      totalNetHours,
      totalCapacityPts,
      totalWorkingDays,
      totalTimeOffDays,
      utilizationPct,
      ptsDelta,
      status,
      availabilityPct: pct(totalNetHours),
      meetingSharePct: pct(totalMeetingHours),
      vacationSharePct: pct(totalVacationHours),
      holidaySharePct: pct(totalHolidayHours),
      overheadSharePct: pct(totalOverheadHours),
      ceremonyHoursPerFullMember: round1(
        activeMeetings.reduce((sum, mt) => {
          const presentDays = Math.max(0, sprintDays - totalHolidayDays);
          if (mt.frequency === 'daily') return sum + mt.hours * presentDays;
          if (mt.frequency === 'weekly') return sum + mt.hours * Math.ceil(sprintDays / 5);
          return sum + mt.hours;
        }, 0)
      ),
    };
  }, [state, sprintDays, effectiveCommittedPts]);

  const updateMember = (id: string, patch: Partial<Omit<CapacityMember, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const handleAddMember = () => {
    const cleanName = sanitizePlainText(newMemberName, 40).trim();
    if (!cleanName) return;
    setState((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          id: `cap-${Date.now()}`,
          name: cleanName,
          role: sanitizePlainText(newMemberRole, 48).trim() || 'Developer',
          hoursPerDay: 7,
          vacationDays: 0,
          vacationNote: '',
          holidayExempt: false,
          personalMeetingHrs: 1,
          focusPct: 85,
        },
      ],
    }));
    setNewMemberName('');
  };

  const handleAddHoliday = () => {
    const cleanName = sanitizePlainText(newHolidayName, 50).trim();
    if (!cleanName) return;
    setState((prev) => ({
      ...prev,
      holidays: [
        ...prev.holidays,
        {
          id: `hol-${Date.now()}`,
          name: cleanName,
          date: sanitizePlainText(newHolidayDate, 20).trim(),
          days: newHolidayDays,
        },
      ],
    }));
    setNewHolidayName('');
    setNewHolidayDate('');
  };

  const handleAddMeeting = () => {
    const cleanName = sanitizePlainText(newMeetingName, 50).trim();
    if (!cleanName) return;
    setState((prev) => ({
      ...prev,
      meetings: [
        ...prev.meetings,
        {
          id: `mtg-${Date.now()}`,
          name: cleanName,
          hours: clampNumber(newMeetingHours, 0.25, 16),
          frequency: newMeetingFreq,
          enabled: true,
        },
      ],
    }));
    setNewMeetingName('');
    setNewMeetingHours(1);
  };

  const handleExportCsv = () => {
    const header = [
      'Sprint',
      'Member',
      'Role',
      'Sprint Days',
      'Hrs/Day',
      'Holidays (d)',
      'Vacation/PTO (d)',
      'Vacation Note',
      'Working Days',
      'Gross Hrs',
      'Holiday Hrs',
      'Vacation Hrs',
      'Shared + Personal Mtg Hrs',
      'Focus %',
      'Buffer %',
      'Net Available Hrs',
      'Est. Story Points',
    ];
    const lines = [
      header.map(neutralizeCsvCell).join(','),
      ...calc.rows.map((r) =>
        [
          project.sprint.title,
          r.name,
          r.role,
          sprintDays,
          r.hoursPerDay,
          r.holidayDaysApplied,
          r.vacationDaysApplied,
          r.vacationNote,
          r.workingDays,
          r.grossHours,
          r.holidayHours,
          r.vacationHours,
          r.totalMeetingHours,
          r.focusPct,
          state.bufferPct,
          r.netHours,
          r.estPoints,
        ]
          .map(neutralizeCsvCell)
          .join(',')
      ),
      [
        project.sprint.title,
        'TOTAL',
        `${state.members.length} members`,
        sprintDays,
        '',
        calc.totalHolidayDays,
        round1(calc.rows.reduce((s, r) => s + r.vacationDaysApplied, 0)),
        '',
        calc.totalWorkingDays,
        calc.totalGrossHours,
        calc.totalHolidayHours,
        calc.totalVacationHours,
        calc.totalMeetingHours,
        '',
        state.bufferPct,
        calc.totalNetHours,
        calc.totalCapacityPts,
      ]
        .map(neutralizeCsvCell)
        .join(','),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(`${project.sprint.title}-capacity`, 'sprint-capacity')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    appendAuditEvent({
      actor: project.displayName,
      category: 'export',
      action: 'Exported Sprint Capacity CSV',
      detail: `${project.sprint.title} · ${state.members.length} members · ${calc.totalNetHours} net hrs · ${calc.totalCapacityPts} est. pts`,
      severity: 'info',
    });
  };

  const handleCopySummary = async () => {
    const lines = [
      `Sprint Capacity — ${project.sprint.title} (${sprintDays} working days, ${calc.totalHolidayDays}d holidays)`,
      `Team: ${state.members.length} members · Gross: ${calc.totalGrossHours}h`,
      `Deductions: Holidays -${calc.totalHolidayHours}h · Vacations -${calc.totalVacationHours}h · Meetings -${calc.totalMeetingHours}h · Focus/Buffer -${calc.totalOverheadHours}h`,
      `Net Available: ${calc.totalNetHours}h ≈ ${calc.totalCapacityPts} pts (${state.hoursPerPoint}h/pt, ${state.bufferPct}% buffer)`,
      `Committed Scope: ${effectiveCommittedPts} pts · Status: ${calc.status} (${calc.utilizationPct}%)`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleResetDefaults = () => {
    setState(createDefaultState());
  };

  const statusTone =
    calc.status === 'Overcommitted'
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : calc.status === 'Optimal Fit'
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
        : 'bg-blue-50 text-blue-800 border-blue-200';

  const statusBarTone =
    calc.status === 'Overcommitted'
      ? 'bg-rose-500'
      : calc.status === 'Optimal Fit'
        ? 'bg-emerald-600'
        : 'bg-blue-600';

  return (
    <div
      className={
        variant === 'standalone'
          ? 'h-full overflow-y-auto p-4 lg:p-6 bg-slate-50/70'
          : 'space-y-3'
      }
    >
      <div className={variant === 'standalone' ? 'max-w-[1440px] mx-auto space-y-4' : 'space-y-3'}>
        {/* Top Header */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Users className="w-4 h-4 text-blue-700 shrink-0" />
                <h2
                  className={
                    variant === 'standalone'
                      ? 'text-base font-bold text-slate-900'
                      : 'text-sm font-bold text-slate-900'
                  }
                >
                  Sprint Capacity Calculator
                </h2>
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[11px] font-semibold">
                  {project.sprint.title} · {sprintDays}d ({sprintWeeks}w)
                </span>
                <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusTone}`}>
                  {calc.status} · {calc.utilizationPct}%
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Estimate realistic team availability after deducting public holidays, vacations/PTO, ceremonies, personal meetings, focus overhead, and contingency buffer.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {variant === 'standalone' && onNavigateView && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateView('sprint-planning')}
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Sprint Planning
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('analytics')}
                    className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Analytics
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? 'Copied' : 'Copy Summary'}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                title="Reset capacity calculator to default sample team, holidays, and ceremonies"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Sprint Parameters Strip */}
          <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="font-medium">Sprint Days</span>
              <input
                type="number"
                min={1}
                max={30}
                value={sprintDays}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    durationDaysOverride: clampNumber(Number(e.target.value) || 10, 1, 30),
                  }))
                }
                className="w-14 px-1.5 py-1 text-center font-mono text-xs border border-slate-200 rounded bg-white"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="font-medium">Hours / Story Point</span>
              <input
                type="number"
                min={0.5}
                max={20}
                step={0.5}
                value={state.hoursPerPoint}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    hoursPerPoint: clampNumber(Number(e.target.value) || 3.5, 0.5, 20),
                  }))
                }
                className="w-14 px-1.5 py-1 text-center font-mono text-xs border border-slate-200 rounded bg-white"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="font-medium">Contingency Buffer %</span>
              <input
                type="number"
                min={0}
                max={40}
                step={5}
                value={state.bufferPct}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    bufferPct: clampNumber(Number(e.target.value) || 0, 0, 40),
                  }))
                }
                className="w-14 px-1.5 py-1 text-center font-mono text-xs border border-slate-200 rounded bg-white"
              />
            </label>

            <span className="text-[11px] text-slate-500 ml-auto font-mono tabular-nums">
              {calc.ceremonyHoursPerFullMember}h ceremonies / member · Avg Hist. Velocity:{' '}
              <strong className="text-slate-800">{avgHistoricalVelocity} pts</strong>
            </span>
          </div>

          {/* 4 KPI Summary Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-200">
            <div className="p-3.5">
              <div className="text-[11px] font-medium text-slate-500">Gross Team Hours</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {calc.totalGrossHours}h
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {state.members.length} members
                </span>
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                {calc.totalWorkingDays} available person-days
              </div>
            </div>

            <div className="p-3.5">
              <div className="text-[11px] font-medium text-slate-500">
                Vacations &amp; Holidays
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-amber-700">
                  -{round1(calc.totalHolidayHours + calc.totalVacationHours)}h
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {calc.totalTimeOffDays}d off
                </span>
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                Holidays: {calc.totalHolidayHours}h · PTO: {calc.totalVacationHours}h
              </div>
            </div>

            <div className="p-3.5">
              <div className="text-[11px] font-medium text-slate-500">
                Meetings &amp; Overhead
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-blue-700">
                  -{round1(calc.totalMeetingHours + calc.totalOverheadHours)}h
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {Math.round(calc.meetingSharePct + calc.overheadSharePct)}%
                </span>
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
                Meetings: {calc.totalMeetingHours}h · Focus/Buffer: {calc.totalOverheadHours}h
              </div>
            </div>

            <div className="p-3.5 bg-emerald-50/40">
              <div className="text-[11px] font-semibold text-emerald-800">
                Net Deliverable Capacity
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-emerald-800">
                  {calc.totalCapacityPts} pts
                </span>
                <span className="text-[11px] text-emerald-700 font-mono font-semibold">
                  {calc.totalNetHours}h
                </span>
              </div>
              <div className="text-[10.5px] text-emerald-700/90 mt-0.5 tabular-nums">
                {calc.availabilityPct}% of gross sprint hours
              </div>
            </div>
          </div>

          {/* Stacked Allocation Breakdown + Committed Load Bar */}
          <div className="px-4 py-3 border-t border-slate-200 space-y-3 bg-slate-50/50">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-700">
                  Gross Hour Allocation ({calc.totalGrossHours}h total)
                </span>
                <div className="flex flex-wrap items-center gap-3 text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                    Net {calc.availabilityPct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-blue-500" />
                    Meetings {calc.meetingSharePct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-amber-500" />
                    Vacations {calc.vacationSharePct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-violet-500" />
                    Holidays {calc.holidaySharePct}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm bg-slate-400" />
                    Focus/Buffer {calc.overheadSharePct}%
                  </span>
                </div>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden flex">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${calc.availabilityPct}%` }}
                  title={`Net Available: ${calc.totalNetHours}h`}
                />
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${calc.meetingSharePct}%` }}
                  title={`Meetings & Ceremonies: ${calc.totalMeetingHours}h`}
                />
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${calc.vacationSharePct}%` }}
                  title={`Vacations / PTO: ${calc.totalVacationHours}h`}
                />
                <div
                  className="h-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${calc.holidaySharePct}%` }}
                  title={`Public Holidays: ${calc.totalHolidayHours}h`}
                />
                <div
                  className="h-full bg-slate-400 transition-all duration-300"
                  style={{ width: `${calc.overheadSharePct}%` }}
                  title={`Focus Overhead & Contingency Buffer: ${calc.totalOverheadHours}h`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                  {calc.status === 'Overcommitted' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  Committed{' '}
                  <strong className="font-mono">{effectiveCommittedPts} pts</strong> vs
                  Calculated Capacity{' '}
                  <strong className="font-mono">{calc.totalCapacityPts} pts</strong>
                </span>
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    calc.ptsDelta < 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {calc.ptsDelta >= 0
                    ? `+${calc.ptsDelta} pts buffer remaining`
                    : `${calc.ptsDelta} pts over capacity`}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${statusBarTone}`}
                  style={{ width: `${Math.min(100, calc.utilizationPct)}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Two-column Holidays & Meetings Editors */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Public & Company Holidays */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-violet-600" />
                Company &amp; Public Holidays
              </h3>
              <span className="font-mono text-[11px] font-semibold text-violet-700 tabular-nums">
                {calc.totalHolidayDays} {calc.totalHolidayDays === 1 ? 'day' : 'days'} deducted
              </span>
            </div>

            <div className="p-3 space-y-2 flex-1">
              {state.holidays.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center border border-dashed border-slate-200 rounded-lg">
                  No holidays scheduled during this sprint.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {state.holidays.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/60 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-900 truncate">{h.name}</div>
                        {h.date && (
                          <div className="text-[10.5px] font-mono text-slate-500">{h.date}</div>
                        )}
                      </div>
                      <select
                        value={h.days}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            holidays: prev.holidays.map((item) =>
                              item.id === h.id
                                ? { ...item, days: Number(e.target.value) === 0.5 ? 0.5 : 1 }
                                : item
                            ),
                          }))
                        }
                        aria-label={`Duration for ${h.name}`}
                        className="px-2 py-0.5 text-[11px] font-mono border border-slate-200 rounded bg-white"
                      >
                        <option value={1}>Full day (1d)</option>
                        <option value={0.5}>Half day (0.5d)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            holidays: prev.holidays.filter((item) => item.id !== h.id),
                          }))
                        }
                        aria-label={`Remove holiday ${h.name}`}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="px-3 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={newHolidayName}
                onChange={(e) => setNewHolidayName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddHoliday();
                }}
                placeholder="Holiday name..."
                className="px-2 py-1 text-xs border border-slate-200 rounded bg-white flex-1 min-w-[130px]"
              />
              <input
                type="date"
                value={newHolidayDate}
                onChange={(e) => setNewHolidayDate(e.target.value)}
                aria-label="Holiday date"
                className="px-2 py-1 text-[11px] font-mono border border-slate-200 rounded bg-white"
              />
              <select
                value={newHolidayDays}
                onChange={(e) =>
                  setNewHolidayDays(Number(e.target.value) === 0.5 ? 0.5 : 1)
                }
                aria-label="Holiday duration"
                className="px-1.5 py-1 text-[11px] font-mono border border-slate-200 rounded bg-white"
              >
                <option value={1}>1d</option>
                <option value={0.5}>0.5d</option>
              </select>
              <button
                type="button"
                onClick={handleAddHoliday}
                disabled={!newHolidayName.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </section>

          {/* Sprint Meetings & Ceremonies */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-blue-600" />
                Sprint Meetings &amp; Ceremonies
              </h3>
              <span className="font-mono text-[11px] font-semibold text-blue-700 tabular-nums">
                {calc.ceremonyHoursPerFullMember}h / attendee
              </span>
            </div>

            <div className="p-3 space-y-1.5 flex-1">
              {state.meetings.map((mt) => (
                <div
                  key={mt.id}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-opacity ${
                    mt.enabled
                      ? 'border-slate-200 bg-slate-50/60'
                      : 'border-slate-100 bg-slate-50/30 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={mt.enabled}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        meetings: prev.meetings.map((item) =>
                          item.id === mt.id ? { ...item, enabled: e.target.checked } : item
                        ),
                      }))
                    }
                    aria-label={`Include ${mt.name}`}
                    className="accent-blue-700 shrink-0"
                  />
                  <span className="font-medium text-slate-900 truncate flex-1">{mt.name}</span>
                  <input
                    type="number"
                    min={0.25}
                    max={16}
                    step={0.25}
                    value={mt.hours}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        meetings: prev.meetings.map((item) =>
                          item.id === mt.id
                            ? { ...item, hours: clampNumber(Number(e.target.value) || 0.25, 0.25, 16) }
                            : item
                        ),
                      }))
                    }
                    aria-label={`Hours for ${mt.name}`}
                    className="w-14 px-1.5 py-0.5 text-center font-mono text-[11px] border border-slate-200 rounded bg-white"
                  />
                  <span className="text-[10.5px] text-slate-500">h</span>
                  <select
                    value={mt.frequency}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        meetings: prev.meetings.map((item) =>
                          item.id === mt.id
                            ? {
                                ...item,
                                frequency:
                                  e.target.value === 'daily' || e.target.value === 'weekly'
                                    ? e.target.value
                                    : 'once',
                              }
                            : item
                        ),
                      }))
                    }
                    aria-label={`Frequency for ${mt.name}`}
                    className="px-1.5 py-0.5 text-[11px] font-mono border border-slate-200 rounded bg-white"
                  >
                    <option value="once">Once</option>
                    <option value="daily">/ day</option>
                    <option value="weekly">/ wk</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        meetings: prev.meetings.filter((item) => item.id !== mt.id),
                      }))
                    }
                    aria-label={`Remove meeting ${mt.name}`}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="px-3 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={newMeetingName}
                onChange={(e) => setNewMeetingName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddMeeting();
                }}
                placeholder="Add ceremony or sync..."
                className="px-2 py-1 text-xs border border-slate-200 rounded bg-white flex-1 min-w-[130px]"
              />
              <input
                type="number"
                min={0.25}
                max={16}
                step={0.25}
                value={newMeetingHours}
                onChange={(e) =>
                  setNewMeetingHours(clampNumber(Number(e.target.value) || 0.5, 0.25, 16))
                }
                aria-label="New meeting duration hours"
                className="w-14 px-1.5 py-1 text-center font-mono text-[11px] border border-slate-200 rounded bg-white"
              />
              <select
                value={newMeetingFreq}
                onChange={(e) =>
                  setNewMeetingFreq(
                    e.target.value === 'daily' || e.target.value === 'weekly'
                      ? e.target.value
                      : 'once'
                  )
                }
                aria-label="New meeting frequency"
                className="px-1.5 py-1 text-[11px] font-mono border border-slate-200 rounded bg-white"
              >
                <option value="once">Once</option>
                <option value="daily">/ day</option>
                <option value="weekly">/ wk</option>
              </select>
              <button
                type="button"
                onClick={handleAddMeeting}
                disabled={!newMeetingName.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </section>
        </div>

        {/* Team Member Availability & Vacations Table */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              Team Availability, Vacations / PTO &amp; Personal Meetings
            </h3>
            <span className="text-[11px] text-slate-500">
              Daily standups automatically skip each member&apos;s vacation and holiday days.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[900px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-semibold">Member</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Hrs/Day</th>
                  <th className="px-2 py-2 font-semibold text-center w-24">Vacation (d)</th>
                  <th className="px-2 py-2 font-semibold w-36">PTO Dates / Note</th>
                  <th className="px-2 py-2 font-semibold text-center w-24">Holidays</th>
                  <th className="px-2 py-2 font-semibold text-center w-24">Extra Mtgs (h)</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Focus %</th>
                  <th className="px-3 py-2 font-semibold text-right w-32">Net Availability</th>
                  <th className="px-2 py-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {calc.rows.map((m) => {
                  const isOwner = m.name.trim().toLowerCase() === 'jamal ahmed';
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {isOwner ? (
                            <img
                              src={project.avatarUrl || AVATAR_ASSET_PATH}
                              alt={m.name}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-slate-800 text-white text-[9.5px] font-semibold inline-flex items-center justify-center shrink-0">
                              {getInitials(m.name)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                            <div className="text-[10.5px] text-slate-500 truncate">{m.role}</div>
                          </div>
                        </div>
                      </td>

                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={12}
                          step={0.5}
                          value={m.hoursPerDay}
                          onChange={(e) =>
                            updateMember(m.id, {
                              hoursPerDay: clampNumber(Number(e.target.value) || 0, 0, 12),
                            })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>

                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={sprintDays}
                          step={0.5}
                          value={m.vacationDays}
                          onChange={(e) =>
                            updateMember(m.id, {
                              vacationDays: clampNumber(Number(e.target.value) || 0, 0, sprintDays),
                            })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>

                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={m.vacationNote}
                          onChange={(e) =>
                            updateMember(m.id, {
                              vacationNote: sanitizePlainText(e.target.value, 60),
                            })
                          }
                          placeholder="e.g. Jan 6–7"
                          className="w-full px-2 py-1 text-[11px] border border-slate-200 rounded bg-white placeholder:text-slate-400"
                        />
                      </td>

                      <td className="px-2 py-2 text-center">
                        <label className="inline-flex flex-col items-center gap-0.5 cursor-pointer text-[10.5px]">
                          <span className="font-mono font-semibold text-violet-700">
                            {m.holidayExempt ? '0d' : `-${m.holidayDaysApplied}d`}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <input
                              type="checkbox"
                              checked={m.holidayExempt}
                              onChange={(e) =>
                                updateMember(m.id, { holidayExempt: e.target.checked })
                              }
                              className="accent-blue-700"
                            />
                            Exempt
                          </span>
                        </label>
                      </td>

                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={40}
                          step={0.5}
                          value={m.personalMeetingHrs}
                          onChange={(e) =>
                            updateMember(m.id, {
                              personalMeetingHrs: clampNumber(Number(e.target.value) || 0, 0, 40),
                            })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>

                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={10}
                          max={100}
                          step={5}
                          value={m.focusPct}
                          onChange={(e) =>
                            updateMember(m.id, {
                              focusPct: clampNumber(Number(e.target.value) || 85, 10, 100),
                            })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>

                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        <div className="font-bold text-slate-900">{m.estPoints} pts</div>
                        <div className="text-[10.5px] text-emerald-700 font-semibold">
                          {m.netHours}h ({m.workingDays}d)
                        </div>
                        <div className="text-[10px] text-slate-500">
                          mtg -{m.totalMeetingHours}h
                        </div>
                      </td>

                      <td className="px-2 py-2 text-right">
                        {state.members.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                members: prev.members.filter((x) => x.id !== m.id),
                              }))
                            }
                            aria-label={`Remove ${m.name}`}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Add team member footer */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddMember();
              }}
              placeholder="Add team member name..."
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white flex-1 min-w-[160px]"
            />
            <input
              type="text"
              value={newMemberRole}
              onChange={(e) => setNewMemberRole(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddMember();
              }}
              placeholder="Role"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white w-44"
            />
            <button
              type="button"
              onClick={handleAddMember}
              disabled={!newMemberName.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Member
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
