import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Flag,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  SkipForward,
  Timer,
  Trash2,
  UserX,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AVATAR_ASSET_PATH } from '../data/defaultProject';
import { ProjectState, UserStory, WorkspaceView } from '../types/agile';
import { safeJsonParse, sanitizePlainText } from '../utils/security';

interface StandupParticipant {
  id: string;
  name: string;
  role: string;
  present: boolean;
}

interface SpokenRecord {
  participantId: string;
  durationSec: number;
}

interface StandupStorageState {
  durationMinutes: number;
  soundEnabled: boolean;
  speakerLimitMode: 'auto' | '90' | '120' | '180';
  participants: StandupParticipant[];
  parkingLot: string;
}

const STANDUP_STORAGE_KEY = 'agile-daily-standup-v1';
const CAPACITY_CALC_KEY = 'agile-sprint-capacity-calc-v1';
const CAPACITY_LEGACY_KEY = 'agile-sprint-capacity-v1';

const DEFAULT_PARTICIPANTS: StandupParticipant[] = [
  { id: 'sp-1', name: 'Jamal Ahmed', role: 'Lead / Product & Engineering', present: true },
  { id: 'sp-2', name: 'API Engineer', role: 'Backend & Persistence', present: true },
  { id: 'sp-3', name: 'QA Specialist', role: 'Verification & Automation', present: true },
  { id: 'sp-4', name: 'Frontend Engineer', role: 'UI & Accessibility', present: true },
];

function loadInitialParticipants(): StandupParticipant[] {
  try {
    const calcRaw = localStorage.getItem(CAPACITY_CALC_KEY);
    if (calcRaw) {
      const parsed = safeJsonParse<{ members?: Array<{ id?: string; name?: string; role?: string }> }>(
        calcRaw,
        {}
      );
      if (Array.isArray(parsed.members) && parsed.members.length > 0) {
        return parsed.members.map((m, idx) => ({
          id: typeof m.id === 'string' && m.id ? m.id : `sp-c-${idx}`,
          name: sanitizePlainText(String(m.name ?? 'Team Member'), 40),
          role: sanitizePlainText(String(m.role ?? 'Developer'), 48),
          present: true,
        }));
      }
    }
    const legRaw = localStorage.getItem(CAPACITY_LEGACY_KEY);
    if (legRaw) {
      const parsed = safeJsonParse<Array<{ id?: string; name?: string; role?: string }>>(
        legRaw,
        []
      );
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((m, idx) => ({
          id: typeof m.id === 'string' && m.id ? m.id : `sp-l-${idx}`,
          name: sanitizePlainText(String(m.name ?? 'Team Member'), 40),
          role: sanitizePlainText(String(m.role ?? 'Developer'), 48),
          present: true,
        }));
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PARTICIPANTS.map((p) => ({ ...p }));
}

function loadStandupState(): StandupStorageState {
  try {
    const raw = localStorage.getItem(STANDUP_STORAGE_KEY);
    if (raw) {
      const parsed = safeJsonParse<Partial<StandupStorageState>>(raw, {});
      if (Array.isArray(parsed.participants) && parsed.participants.length > 0) {
        return {
          durationMinutes:
            typeof parsed.durationMinutes === 'number' && parsed.durationMinutes >= 1
              ? Math.min(60, Math.round(parsed.durationMinutes))
              : 15,
          soundEnabled: parsed.soundEnabled !== false,
          speakerLimitMode:
            parsed.speakerLimitMode === '90' ||
            parsed.speakerLimitMode === '120' ||
            parsed.speakerLimitMode === '180'
              ? parsed.speakerLimitMode
              : 'auto',
          participants: parsed.participants.map((p, idx) => ({
            id: typeof p.id === 'string' && p.id ? p.id : `sp-${idx}`,
            name: sanitizePlainText(String(p.name ?? 'Team Member'), 40),
            role: sanitizePlainText(String(p.role ?? 'Developer'), 48),
            present: p.present !== false,
          })),
          parkingLot: typeof parsed.parkingLot === 'string' ? parsed.parkingLot.slice(0, 2000) : '',
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    durationMinutes: 15,
    soundEnabled: true,
    speakerLimitMode: 'auto',
    participants: loadInitialParticipants(),
    parkingLot: '',
  };
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.abs(Math.floor(totalSeconds)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name.slice(0, 2) || 'TM').toUpperCase();
}

function playToneSequence(
  notes: Array<{ freq: number; delay: number; duration: number; gain?: number }>,
  audioCtxRef: React.MutableRefObject<AudioContext | null>
) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    notes.forEach(({ freq, delay, duration, gain = 0.14 }) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      env.gain.setValueAtTime(0.0001, now + delay);
      env.gain.exponentialRampToValueAtTime(gain, now + delay + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.04);
    });
  } catch {
    // ignore Web Audio errors on restricted devices
  }
}

interface DailyStandupTimerProps {
  project: ProjectState;
  onNavigateView?: (view: WorkspaceView) => void;
  onSelectStory?: (story: UserStory) => void;
}

export const DailyStandupTimer: React.FC<DailyStandupTimerProps> = ({
  project,
  onNavigateView,
  onSelectStory,
}) => {
  const [config, setConfig] = useState<StandupStorageState>(loadStandupState);
  const [remainingSec, setRemainingSec] = useState<number>(() => config.durationMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [speakerElapsedSec, setSpeakerElapsedSec] = useState(0);
  const [spoken, setSpoken] = useState<SpokenRecord[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rouletteName, setRouletteName] = useState<string | null>(null);
  const [copiedNotes, setCopiedNotes] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Developer');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const warnedOneMinRef = useRef(false);
  const warnedFinishRef = useRef(false);
  const warnedSpeakerRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STANDUP_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore quota errors
    }
  }, [config]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const totalSec = Math.max(60, config.durationMinutes * 60);
  const presentParticipants = useMemo(
    () => config.participants.filter((p) => p.present),
    [config.participants]
  );

  const perSpeakerLimitSec = useMemo(() => {
    if (config.speakerLimitMode !== 'auto') return Number(config.speakerLimitMode);
    const count = Math.max(1, presentParticipants.length);
    return Math.max(30, Math.floor(totalSec / count));
  }, [config.speakerLimitMode, presentParticipants.length, totalSec]);

  const spokenIds = useMemo(() => new Set(spoken.map((r) => r.participantId)), [spoken]);
  const remainingQueue = useMemo(
    () =>
      presentParticipants.filter(
        (p) => !spokenIds.has(p.id) && p.id !== activeSpeakerId
      ),
    [presentParticipants, spokenIds, activeSpeakerId]
  );
  const activeSpeaker = useMemo(
    () => config.participants.find((p) => p.id === activeSpeakerId) ?? null,
    [config.participants, activeSpeakerId]
  );

  const playWarningChime = useCallback(() => {
    if (!config.soundEnabled) return;
    playToneSequence(
      [
        { freq: 659.25, delay: 0, duration: 0.22, gain: 0.13 },
        { freq: 880, delay: 0.24, duration: 0.28, gain: 0.13 },
      ],
      audioCtxRef
    );
  }, [config.soundEnabled]);

  const playPickChime = useCallback(() => {
    if (!config.soundEnabled) return;
    playToneSequence(
      [
        { freq: 523.25, delay: 0, duration: 0.16, gain: 0.12 },
        { freq: 783.99, delay: 0.12, duration: 0.22, gain: 0.12 },
      ],
      audioCtxRef
    );
  }, [config.soundEnabled]);

  const playCompleteChime = useCallback(() => {
    if (!config.soundEnabled) return;
    playToneSequence(
      [
        { freq: 523.25, delay: 0, duration: 0.32, gain: 0.15 },
        { freq: 659.25, delay: 0.18, duration: 0.32, gain: 0.15 },
        { freq: 783.99, delay: 0.36, duration: 0.55, gain: 0.16 },
      ],
      audioCtxRef
    );
  }, [config.soundEnabled]);

  const playSpeakerTickChime = useCallback(() => {
    if (!config.soundEnabled) return;
    playToneSequence(
      [{ freq: 587.33, delay: 0, duration: 0.24, gain: 0.11 }],
      audioCtxRef
    );
  }, [config.soundEnabled]);

  // Main 1-second timer loop
  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setRemainingSec((prev) => {
        const next = prev - 1;
        if (next === 60 && !warnedOneMinRef.current) {
          warnedOneMinRef.current = true;
          playWarningChime();
        }
        if (next <= 0 && !warnedFinishRef.current) {
          warnedFinishRef.current = true;
          playCompleteChime();
        }
        return next;
      });
      if (activeSpeakerId) {
        setSpeakerElapsedSec((prev) => {
          const next = prev + 1;
          if (next === perSpeakerLimitSec && !warnedSpeakerRef.current) {
            warnedSpeakerRef.current = true;
            playSpeakerTickChime();
          }
          return next;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [
    isRunning,
    activeSpeakerId,
    perSpeakerLimitSec,
    playWarningChime,
    playCompleteChime,
    playSpeakerTickChime,
  ]);

  const finalizeCurrentSpeaker = useCallback(() => {
    if (!activeSpeakerId) return;
    setSpoken((prev) => {
      if (prev.some((r) => r.participantId === activeSpeakerId)) return prev;
      return [...prev, { participantId: activeSpeakerId, durationSec: speakerElapsedSec }];
    });
  }, [activeSpeakerId, speakerElapsedSec]);

  const pickRandomSpeaker = useCallback(() => {
    if (isSpinning) return;

    const pool = presentParticipants.filter(
      (p) => !spokenIds.has(p.id) && p.id !== activeSpeakerId
    );
    if (pool.length === 0) {
      if (activeSpeakerId) {
        finalizeCurrentSpeaker();
        setActiveSpeakerId(null);
        setSpeakerElapsedSec(0);
      }
      return;
    }

    if (activeSpeakerId) {
      finalizeCurrentSpeaker();
    }

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    warnedSpeakerRef.current = false;

    if (pool.length === 1) {
      setActiveSpeakerId(chosen.id);
      setSpeakerElapsedSec(0);
      playPickChime();
      return;
    }

    setIsSpinning(true);
    let ticks = 0;
    const maxTicks = 9;
    if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
    spinTimerRef.current = window.setInterval(() => {
      ticks += 1;
      const preview = pool[ticks % pool.length];
      setRouletteName(preview.name);
      if (ticks >= maxTicks) {
        if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
        spinTimerRef.current = null;
        setRouletteName(null);
        setIsSpinning(false);
        setActiveSpeakerId(chosen.id);
        setSpeakerElapsedSec(0);
        playPickChime();
      }
    }, 75);
  }, [isSpinning, presentParticipants, spokenIds, activeSpeakerId, finalizeCurrentSpeaker, playPickChime]);

  const handleSelectSpecificSpeaker = (id: string) => {
    if (id === activeSpeakerId) return;
    if (activeSpeakerId) finalizeCurrentSpeaker();
    warnedSpeakerRef.current = false;
    setActiveSpeakerId(id);
    setSpeakerElapsedSec(0);
    playPickChime();
  };

  const handleResetTimer = () => {
    if (spinTimerRef.current) window.clearInterval(spinTimerRef.current);
    setIsRunning(false);
    setIsSpinning(false);
    setRouletteName(null);
    setRemainingSec(config.durationMinutes * 60);
    setActiveSpeakerId(null);
    setSpeakerElapsedSec(0);
    setSpoken([]);
    warnedOneMinRef.current = false;
    warnedFinishRef.current = false;
    warnedSpeakerRef.current = false;
  };

  const handleSetDuration = (mins: number) => {
    const safe = Math.max(1, Math.min(60, Math.round(mins)));
    setConfig((prev) => ({ ...prev, durationMinutes: safe }));
    setIsRunning(false);
    setRemainingSec(safe * 60);
    warnedOneMinRef.current = false;
    warnedFinishRef.current = false;
  };

  const handleAdjustRemaining = (deltaSec: number) => {
    setRemainingSec((prev) => {
      const next = Math.max(0, prev + deltaSec);
      if (next > 60) warnedOneMinRef.current = false;
      if (next > 0) warnedFinishRef.current = false;
      return next;
    });
  };

  const handleAddParticipant = () => {
    const clean = sanitizePlainText(newName, 40).trim();
    if (!clean) return;
    setConfig((prev) => ({
      ...prev,
      participants: [
        ...prev.participants,
        {
          id: `sp-${Date.now()}`,
          name: clean,
          role: sanitizePlainText(newRole, 48).trim() || 'Developer',
          present: true,
        },
      ],
    }));
    setNewName('');
  };

  const handleCopyParkingLot = async () => {
    const text = [
      `Daily Standup — ${project.sprint.title} (${new Date().toLocaleDateString()})`,
      `Spoken: ${spoken.length + (activeSpeakerId ? 1 : 0)}/${presentParticipants.length}`,
      config.parkingLot.trim()
        ? `\nParking Lot / Blockers:\n${config.parkingLot.trim()}`
        : '\nNo parking lot items noted.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotes(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedNotes(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const boardStats = useMemo(() => {
    const inProgress = project.stories.filter((s) => s.column === 'in-progress');
    const reviewQa = project.stories.filter((s) => s.column === 'review-qa');
    const flagged = project.stories.filter((s) => Boolean(s.flagged));
    return {
      inProgressCount: inProgress.length,
      inProgressPts: inProgress.reduce((sum, s) => sum + (s.estimate ?? 0), 0),
      reviewCount: reviewQa.length,
      flaggedStories: flagged,
    };
  }, [project.stories]);

  // SVG progress ring geometry
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const isOvertime = remainingSec < 0;
  const progressRatio = Math.min(1, Math.max(0, remainingSec / totalSec));
  const strokeDashoffset = circumference * (1 - progressRatio);

  const urgency =
    remainingSec <= 60
      ? {
          ring: '#E11D48',
          text: 'text-rose-600',
          badge: 'bg-rose-50 text-rose-800 border-rose-200',
          label: isOvertime ? 'Overtime' : 'Final Minute',
        }
      : remainingSec <= 180
        ? {
            ring: '#D97706',
            text: 'text-amber-600',
            badge: 'bg-amber-50 text-amber-800 border-amber-200',
            label: 'Wrap Up',
          }
        : {
            ring: '#059669',
            text: 'text-slate-900',
            badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
            label: isRunning ? 'On Pace' : 'Ready',
          };

  const speakerPct = Math.min(100, Math.round((speakerElapsedSec / perSpeakerLimitSec) * 100));
  const speakerOver = speakerElapsedSec > perSpeakerLimitSec;
  const roundComplete =
    presentParticipants.length > 0 &&
    remainingQueue.length === 0 &&
    !activeSpeakerId &&
    spoken.length >= presentParticipants.length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-full overflow-y-auto p-4 lg:p-6 bg-slate-50/70">
        <div className="max-w-[1360px] mx-auto space-y-4">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Timer className="w-5 h-5 text-blue-700" />
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  Daily Standup Timer &amp; Speaker Selector
                </h1>
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[11px] font-semibold">
                  {project.sprint.title}
                </span>
                <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${urgency.badge}`}>
                  {urgency.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Timebox your 15-minute Daily Scrum with acoustic chimes, fair random speaker rotation, and live blocker visibility.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                  config.soundEnabled
                    ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    : 'bg-slate-100 border-slate-300 text-slate-500'
                }`}
              >
                {config.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                {config.soundEnabled ? 'Sound On' : 'Muted'}
              </button>
              <button
                type="button"
                onClick={playCompleteChime}
                disabled={!config.soundEnabled}
                title="Preview end-of-standup chime"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <Bell className="w-3.5 h-3.5" />
                Test Chime
              </button>
              {onNavigateView && (
                <button
                  type="button"
                  onClick={() => onNavigateView('board')}
                  className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Open Board
                </button>
              )}
            </div>
          </div>

          {/* Main Grid: Timer (Left) + Random Speaker Selector (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Countdown Clock */}
            <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  {[10, 15, 20].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSetDuration(m)}
                      className={`px-2.5 py-1 rounded font-mono font-semibold transition-colors ${
                        config.durationMinutes === m
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => handleAdjustRemaining(-60)}
                    className="px-2 py-1 rounded border border-slate-200 bg-white font-mono text-slate-600 hover:bg-slate-50"
                    title="Subtract 1 minute"
                  >
                    -1m
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustRemaining(60)}
                    className="px-2 py-1 rounded border border-slate-200 bg-white font-mono text-slate-600 hover:bg-slate-50"
                    title="Add 1 minute"
                  >
                    +1m
                  </button>
                </div>
              </div>

              {/* SVG Countdown Ring */}
              <div className="flex flex-col items-center justify-center py-2">
                <div className="relative w-52 h-52 flex items-center justify-center">
                  <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
                    <circle
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="10"
                    />
                    <motion.circle
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke={urgency.ring}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      animate={{ strokeDashoffset }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span
                      className={`text-4xl font-bold font-mono tabular-nums tracking-tight ${urgency.text}`}
                    >
                      {isOvertime ? '-' : ''}
                      {formatClock(remainingSec)}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1 font-medium">
                      {isOvertime
                        ? 'Past timebox'
                        : `${config.durationMinutes}-min standup · ${presentParticipants.length} present`}
                    </span>
                    <span className="text-[10.5px] font-mono text-slate-400 mt-0.5 tabular-nums">
                      ~{formatClock(perSpeakerLimitSec)} / speaker
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary Timer Controls */}
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsRunning((r) => !r)}
                  className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                    isRunning
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-blue-700 hover:bg-blue-800'
                  }`}
                >
                  {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isRunning ? 'Pause' : remainingSec < totalSec ? 'Resume' : 'Start Standup'}
                </button>
                <button
                  type="button"
                  onClick={handleResetTimer}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              {/* Per-Speaker Slot Setting */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">Speaker Timebox</span>
                <select
                  value={config.speakerLimitMode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      speakerLimitMode:
                        e.target.value === '90' ||
                        e.target.value === '120' ||
                        e.target.value === '180'
                          ? e.target.value
                          : 'auto',
                    }))
                  }
                  className="px-2 py-1 text-xs font-mono border border-slate-200 rounded bg-white text-slate-800"
                >
                  <option value="auto">Auto (equal split)</option>
                  <option value="90">1:30 per speaker</option>
                  <option value="120">2:00 per speaker</option>
                  <option value="180">3:00 per speaker</option>
                </select>
              </div>

              {/* Live Board Snapshot */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-center">
                  <div className="text-[10.5px] text-slate-500">In Progress</div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                    {boardStats.inProgressCount} ({boardStats.inProgressPts}p)
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-center">
                  <div className="text-[10.5px] text-slate-500">Review / QA</div>
                  <div className="font-mono text-sm font-bold text-violet-700 tabular-nums mt-0.5">
                    {boardStats.reviewCount}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-center">
                  <div className="text-[10.5px] text-rose-700 font-medium">Blocked</div>
                  <div className="font-mono text-sm font-bold text-rose-700 tabular-nums mt-0.5">
                    {boardStats.flaggedStories.length}
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Random Speaker Selector + Roster + Parking Lot */}
            <div className="lg:col-span-7 space-y-4">
              {/* Spotlight Active Speaker Card */}
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Random Speaker Selector
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {spoken.length + (activeSpeakerId ? 1 : 0)} of {presentParticipants.length} present members called
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={pickRandomSpeaker}
                      disabled={isSpinning || (remainingQueue.length === 0 && !activeSpeakerId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-40"
                    >
                      {activeSpeakerId && remainingQueue.length === 0 ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : activeSpeakerId ? (
                        <SkipForward className="w-3.5 h-3.5" />
                      ) : (
                        <Shuffle className="w-3.5 h-3.5" />
                      )}
                      {isSpinning
                        ? 'Picking...'
                        : activeSpeakerId && remainingQueue.length === 0
                          ? 'Finish Round'
                          : activeSpeakerId
                            ? 'Next Random'
                            : 'Pick Random Speaker'}
                    </motion.button>
                  </div>
                </div>

                <div className="p-4">
                  <AnimatePresence mode="wait">
                    {isSpinning && rouletteName ? (
                      <motion.div
                        key="spinning"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="rounded-lg border-2 border-dashed border-blue-400 bg-blue-50/70 p-6 text-center"
                      >
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                          Selecting next speaker...
                        </div>
                        <div className="text-2xl font-bold text-slate-900 mt-1">
                          {rouletteName}
                        </div>
                      </motion.div>
                    ) : activeSpeaker ? (
                      <motion.div
                        key={activeSpeaker.id}
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {activeSpeaker.name.trim().toLowerCase() === 'jamal ahmed' ? (
                              <img
                                src={project.avatarUrl || AVATAR_ASSET_PATH}
                                alt={activeSpeaker.name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover border-2 border-blue-500 shrink-0"
                              />
                            ) : (
                              <span className="w-11 h-11 rounded-full bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center shrink-0">
                                {getInitials(activeSpeaker.name)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="text-[10.5px] font-bold uppercase tracking-wider text-blue-700">
                                Speaking Now
                              </div>
                              <div className="text-lg font-bold text-slate-900 truncate">
                                {activeSpeaker.name}
                              </div>
                              <div className="text-xs text-slate-600 truncate">
                                {activeSpeaker.role}
                              </div>
                            </div>
                          </div>

                          <div className="text-right font-mono tabular-nums">
                            <div
                              className={`text-xl font-bold ${
                                speakerOver ? 'text-rose-600' : 'text-slate-900'
                              }`}
                            >
                              {formatClock(speakerElapsedSec)}
                            </div>
                            <div className="text-[10.5px] text-slate-500">
                              target {formatClock(perSpeakerLimitSec)}
                            </div>
                          </div>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              speakerOver ? 'bg-rose-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${speakerPct}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-700">
                          <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                            <strong className="text-slate-900">1. Yesterday</strong> — completed toward Sprint Goal
                          </div>
                          <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                            <strong className="text-slate-900">2. Today</strong> — next focus &amp; pairing
                          </div>
                          <div className="rounded bg-white border border-slate-200 px-2.5 py-1.5">
                            <strong className="text-slate-900">3. Blockers</strong> — risks or help needed
                          </div>
                        </div>
                      </motion.div>
                    ) : roundComplete ? (
                      <motion.div
                        key="done"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-5 text-center space-y-2"
                      >
                        <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                        <div className="text-sm font-bold text-emerald-900">
                          Everyone has checked in!
                        </div>
                        <p className="text-xs text-emerald-800">
                          Use any remaining time for blocker follow-ups or click Reset for a fresh round.
                        </p>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="idle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center"
                      >
                        <p className="text-xs text-slate-600">
                          Click <strong>Pick Random Speaker</strong> to randomly call on the first teammate, or click any name below.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Roster List */}
                  <div className="mt-4 space-y-1.5">
                    {config.participants.map((p) => {
                      const rec = spoken.find((r) => r.participantId === p.id);
                      const isCurrent = p.id === activeSpeakerId;
                      const isOwner = p.name.trim().toLowerCase() === 'jamal ahmed';
                      return (
                        <div
                          key={p.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs transition-colors ${
                            isCurrent
                              ? 'border-blue-400 bg-blue-50/60'
                              : !p.present
                                ? 'border-slate-100 bg-slate-50/40 opacity-55'
                                : rec
                                  ? 'border-emerald-200 bg-emerald-50/40'
                                  : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={!p.present}
                            onClick={() => handleSelectSpecificSpeaker(p.id)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left disabled:pointer-events-none"
                          >
                            {isOwner ? (
                              <img
                                src={project.avatarUrl || AVATAR_ASSET_PATH}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <span className="w-6 h-6 rounded-full bg-slate-800 text-white text-[9.5px] font-semibold inline-flex items-center justify-center shrink-0">
                                {getInitials(p.name)}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                                <span>{p.name}</span>
                                {isCurrent && (
                                  <span className="text-[10px] font-bold text-blue-700">
                                    Active
                                  </span>
                                )}
                                {rec && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-emerald-700">
                                    <Check className="w-3 h-3" />
                                    {formatClock(rec.durationSec)}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-slate-500 truncate">{p.role}</div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (isCurrent) setActiveSpeakerId(null);
                                setConfig((prev) => ({
                                  ...prev,
                                  participants: prev.participants.map((x) =>
                                    x.id === p.id ? { ...x, present: !x.present } : x
                                  ),
                                }));
                              }}
                              title={p.present ? 'Mark absent today' : 'Mark present today'}
                              className={`p-1 rounded text-[11px] ${
                                p.present
                                  ? 'text-slate-400 hover:text-amber-600'
                                  : 'text-amber-600 bg-amber-50'
                              }`}
                            >
                              <UserX className="w-3.5 h-3.5" />
                            </button>
                            {config.participants.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isCurrent) setActiveSpeakerId(null);
                                  setConfig((prev) => ({
                                    ...prev,
                                    participants: prev.participants.filter((x) => x.id !== p.id),
                                  }));
                                }}
                                aria-label={`Remove ${p.name}`}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Participant */}
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddParticipant();
                      }}
                      placeholder="Add participant..."
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white flex-1 min-w-[140px]"
                    />
                    <input
                      type="text"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddParticipant();
                      }}
                      placeholder="Role"
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white w-36"
                    />
                    <button
                      type="button"
                      onClick={handleAddParticipant}
                      disabled={!newName.trim()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </section>

              {/* Active Blockers & Parking Lot */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Flag className="w-3.5 h-3.5 text-rose-500" />
                      Flagged Blockers ({boardStats.flaggedStories.length})
                    </h3>
                  </div>
                  {boardStats.flaggedStories.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      No flagged blockers on the active board.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                      {boardStats.flaggedStories.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => onSelectStory?.(s)}
                            className="w-full text-left px-2.5 py-1.5 rounded border border-rose-200 bg-rose-50/60 hover:bg-rose-50 text-xs flex items-start gap-1.5"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                            <span className="truncate font-medium text-rose-900">
                              #{s.number} {s.title}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 flex flex-col">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">
                      Parking Lot &amp; Follow-Ups
                    </h3>
                    <button
                      type="button"
                      onClick={handleCopyParkingLot}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      {copiedNotes ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <ClipboardCopy className="w-3 h-3" />
                      )}
                      {copiedNotes ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={config.parkingLot}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        parkingLot: e.target.value.slice(0, 2000),
                      }))
                    }
                    placeholder="Capture deep-dive topics or action items to resolve after the 15-minute standup..."
                    className="flex-1 w-full resize-none rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </section>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
};
