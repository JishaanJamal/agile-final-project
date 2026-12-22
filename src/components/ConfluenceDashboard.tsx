import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Hand,
  HelpCircle,
  Keyboard,
  Lock,
  Minus,
  MoreHorizontal,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DEFAULT_CONFLUENCE_NOTES } from '../data/defaultProject';
import {
  ConfluenceColumnId,
  ConfluenceStamp,
  ConfluenceStickyNote,
  ProjectState,
} from '../types/agile';

interface ConfluenceDashboardProps {
  project: ProjectState;
  onAddNote: (column: ConfluenceColumnId, text: string) => void;
  onUpdateNote: (
    noteId: string,
    updates: Partial<Omit<ConfluenceStickyNote, 'id' | 'createdAt'>>
  ) => void;
  onDeleteNote: (noteId: string) => void;
  onMoveNote: (noteId: string, column: ConfluenceColumnId) => void;
  onToggleStamp: (noteId: string, stamp: ConfluenceStamp) => void;
  onDuplicateNote: (
    sourceNote: ConfluenceStickyNote,
    targetColumn?: ConfluenceColumnId
  ) => void;
  onClearAllStamps: () => void;
  onSyncFromKanban: () => void;
  onNotify: (message: string) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

interface ColumnConfig {
  id: ConfluenceColumnId;
  label: string;
  tabBg: string;
  tabText: string;
  panelBg: string;
  panelBorder: string;
  noteBg: string;
  noteBorder: string;
  noteHover: string;
  noteText: string;
}

const CONFLUENCE_COLUMNS: ColumnConfig[] = [
  {
    id: 'todo',
    label: 'To do',
    tabBg: 'bg-[#F5CD47]',
    tabText: 'text-[#3D2E00]',
    panelBg: 'bg-[#FEF7D6]/85',
    panelBorder: 'border-[#F5CD47]',
    noteBg: 'bg-[#FCE89D]',
    noteBorder: 'border-[#F2D36B]',
    noteHover: 'hover:bg-[#FAE285]',
    noteText: 'text-[#423200]',
  },
  {
    id: 'in-progress',
    label: 'In progress',
    tabBg: 'bg-[#579DFF]',
    tabText: 'text-[#0B2A5B]',
    panelBg: 'bg-[#E9F2FF]/85',
    panelBorder: 'border-[#579DFF]',
    noteBg: 'bg-[#CFE3FF]',
    noteBorder: 'border-[#A6CBFF]',
    noteHover: 'hover:bg-[#BDD8FF]',
    noteText: 'text-[#0F2F5E]',
  },
  {
    id: 'in-review',
    label: 'In review',
    tabBg: 'bg-[#9F8FEF]',
    tabText: 'text-[#281C66]',
    panelBg: 'bg-[#F3F0FF]/85',
    panelBorder: 'border-[#9F8FEF]',
    noteBg: 'bg-[#DFD8FD]',
    noteBorder: 'border-[#C2B6F7]',
    noteHover: 'hover:bg-[#D2C9FB]',
    noteText: 'text-[#2B1D69]',
  },
  {
    id: 'blocked',
    label: 'Blocked',
    tabBg: 'bg-[#F87168]',
    tabText: 'text-[#4D100C]',
    panelBg: 'bg-[#FFECEB]/85',
    panelBorder: 'border-[#F87168]',
    noteBg: 'bg-[#FFD2CE]',
    noteBorder: 'border-[#F7B2AC]',
    noteHover: 'hover:bg-[#FFC1BC]',
    noteText: 'text-[#521410]',
  },
  {
    id: 'done',
    label: 'Done',
    tabBg: 'bg-[#4BCE97]',
    tabText: 'text-[#093D28]',
    panelBg: 'bg-[#E6F9F0]/85',
    panelBorder: 'border-[#4BCE97]',
    noteBg: 'bg-[#BEF0D9]',
    noteBorder: 'border-[#8FE3BE]',
    noteHover: 'hover:bg-[#AAE9CC]',
    noteText: 'text-[#0D422C]',
  },
];

const STAMP_META: Record<ConfluenceStamp, { emoji: string; label: string }> = {
  'thumbs-up': { emoji: '👍', label: 'Thumbs up' },
  heart: { emoji: '❤️', label: 'Heart' },
  party: { emoji: '🎉', label: 'Celebrate' },
};

const SHORTCUTS_LIST = [
  { keys: '?', desc: 'Open keyboard shortcuts guide' },
  { keys: 'V', desc: 'Select / move sticky notes tool' },
  { keys: 'H', desc: 'Hand tool (pan around canvas)' },
  { keys: 'Right-drag', desc: 'Pan canvas from any empty spot' },
  { keys: 'N', desc: 'Add a new sticky note to To do' },
  { keys: 'T', desc: 'Start / pause countdown timer' },
  { keys: 'Double-click', desc: 'Edit sticky note text inline' },
  { keys: 'Right-click', desc: 'Open object context menu' },
  { keys: 'Ctrl/Cmd + C', desc: 'Copy selected sticky note' },
  { keys: 'Ctrl/Cmd + V', desc: 'Paste copied sticky note' },
  { keys: 'Ctrl/Cmd + D', desc: 'Duplicate selected sticky note' },
  { keys: 'Del', desc: 'Delete selected unlocked note' },
  { keys: 'Esc', desc: 'Clear selection / exit stamp tool' },
];

type ToolMode = 'select' | 'hand' | ConfluenceStamp;

interface ContextMenuState {
  x: number;
  y: number;
  noteId?: string;
  column: ConfluenceColumnId;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio context restrictions
  }
}

export const ConfluenceDashboard: React.FC<ConfluenceDashboardProps> = ({
  project,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onMoveNote,
  onToggleStamp,
  onDuplicateNote,
  onClearAllStamps,
  onSyncFromKanban,
  onNotify,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const notes = project.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES;

  // Layout & tool state
  const [tipsOpen, setTipsOpen] = useState(true);
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [copiedNote, setCopiedNote] = useState<ConfluenceStickyNote | null>(null);

  // Canvas pan & zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);

  // Drag & drop note state
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<ConfluenceColumnId | null>(null);

  // Menus & modals
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [stampMenuOpen, setStampMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [addingColumn, setAddingColumn] = useState<ConfluenceColumnId | null>(null);
  const [newNoteText, setNewNoteText] = useState('');

  // Timer state (matches screenshot's 00:10 default)
  const [timerDuration, setTimerDuration] = useState(10);
  const [timerSeconds, setTimerSeconds] = useState(10);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMuted, setTimerMuted] = useState(false);
  const [floatingTimerOpen, setFloatingTimerOpen] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);

  // Countdown tick effect
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (!timerMuted) playChime();
          onNotify('Timer finished!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMuted, onNotify]);

  // Dismiss menus on outside click
  useEffect(() => {
    const handlePointerDown = () => {
      setContextMenu(null);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const contextNote = useMemo(
    () =>
      contextMenu?.noteId
        ? notes.find((n) => n.id === contextMenu.noteId) ?? null
        : null,
    [notes, contextMenu]
  );

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleToggleTimer = useCallback(() => {
    setTimerRunning((prev) => {
      if (!prev && timerSeconds === 0) {
        setTimerSeconds(timerDuration);
      }
      return !prev;
    });
  }, [timerSeconds, timerDuration]);

  const handleStopResetTimer = useCallback(() => {
    setTimerRunning(false);
    setTimerSeconds(timerDuration);
  }, [timerDuration]);

  const handleAddMinute = useCallback(() => {
    setTimerDuration((d) => d + 60);
    setTimerSeconds((s) => s + 60);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setContextMenu(null);
        setMoreMenuOpen(false);
        setStampMenuOpen(false);
        setShortcutsOpen(false);
        setEditingNoteId(null);
        setAddingColumn(null);
        setToolMode('select');
        setSelectedNoteId(null);
        return;
      }

      if (isInput) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c' && selectedNote) {
        setCopiedNote(selectedNote);
        onNotify('Sticky note copied');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v' && copiedNote) {
        e.preventDefault();
        onDuplicateNote(copiedNote, copiedNote.column);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selectedNote) {
        e.preventDefault();
        onDuplicateNote(selectedNote, selectedNote.column);
        return;
      }
      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedNote &&
        !selectedNote.locked
      ) {
        e.preventDefault();
        onDeleteNote(selectedNote.id);
        setSelectedNoteId(null);
        return;
      }
      if (e.key.toLowerCase() === 'v') {
        setToolMode('select');
      } else if (e.key.toLowerCase() === 'h') {
        setToolMode('hand');
      } else if (e.key.toLowerCase() === 't') {
        handleToggleTimer();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setAddingColumn('todo');
        setNewNoteText('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedNote,
    copiedNote,
    onDeleteNote,
    onDuplicateNote,
    onNotify,
    handleToggleTimer,
  ]);

  // Canvas panning handlers (right-click drag, middle-click drag, or hand tool drag)
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const isRightButton = e.button === 2;
    const isMiddleButton = e.button === 1;
    const isLeftHand = e.button === 0 && toolMode === 'hand';
    if (!isRightButton && !isMiddleButton && !isLeftHand) return;

    if (isRightButton || isMiddleButton || isLeftHand) {
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        originX: pan.x,
        originY: pan.y,
      };
      setIsPanning(true);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({
      x: panStartRef.current.originX + dx,
      y: panStartRef.current.originY + dy,
    });
  };

  const handleCanvasMouseUp = () => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
    }
  };

  const startEditingNote = (note: ConfluenceStickyNote) => {
    if (note.locked) {
      onNotify('Unlock this sticky note to edit it');
      return;
    }
    setEditingNoteId(note.id);
    setEditingDraft(note.text);
  };

  const commitEditingNote = () => {
    if (!editingNoteId) return;
    const trimmed = editingDraft.trim();
    if (trimmed) {
      onUpdateNote(editingNoteId, { text: trimmed });
    }
    setEditingNoteId(null);
    setEditingDraft('');
  };

  const handleSubmitNewNote = (column: ConfluenceColumnId) => {
    const trimmed = newNoteText.trim();
    if (trimmed) {
      onAddNote(column, trimmed);
    }
    setNewNoteText('');
    setAddingColumn(null);
  };

  const handleNoteClick = (e: React.MouseEvent, note: ConfluenceStickyNote) => {
    e.stopPropagation();
    if (toolMode === 'thumbs-up' || toolMode === 'heart' || toolMode === 'party') {
      onToggleStamp(note.id, toolMode);
      return;
    }
    setSelectedNoteId(note.id);
  };

  const handleNoteContextMenu = (
    e: React.MouseEvent,
    note: ConfluenceStickyNote
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedNoteId(note.id);
    const menuWidth = 216;
    const menuHeight = 320;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 12);
    setContextMenu({ x, y, noteId: note.id, column: note.column });
  };

  const handleColumnContextMenu = (
    e: React.MouseEvent,
    column: ConfluenceColumnId
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const x = Math.min(e.clientX, window.innerWidth - 210);
    const y = Math.min(e.clientY, window.innerHeight - 180);
    setContextMenu({ x, y, column });
  };

  const timerProgress =
    timerDuration > 0 ? Math.max(0, Math.min(1, timerSeconds / timerDuration)) : 0;
  const arcLength = 141.37; // Half-circle radius 45 => pi * 45
  const strokeDashoffset = arcLength * (1 - timerProgress);

  const renderTimerCard = (compact = false) => (
    <div
      className={`rounded-lg border border-slate-200 bg-white shadow-sm ${
        compact ? 'p-3 w-52' : 'p-2.5 w-36 shrink-0'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <button
          type="button"
          onClick={() => setTimerMuted((m) => !m)}
          title={timerMuted ? 'Unmute chime' : 'Mute chime'}
          className="p-0.5 text-slate-400 hover:text-slate-700"
        >
          {timerMuted ? (
            <VolumeX className="w-3 h-3" />
          ) : (
            <Volume2 className="w-3 h-3" />
          )}
        </button>
        <button
          type="button"
          onClick={handleStopResetTimer}
          title="Reset timer"
          className="p-0.5 text-slate-400 hover:text-slate-700"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 110 64" className={compact ? 'w-36 h-20' : 'w-28 h-16'}>
          <defs>
            <linearGradient id="confTimerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F5CD47" />
              <stop offset="45%" stopColor="#4BCE97" />
              <stop offset="75%" stopColor="#579DFF" />
              <stop offset="100%" stopColor="#9F8FEF" />
            </linearGradient>
          </defs>
          <path
            d="M 10 56 A 45 45 0 0 1 100 56"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 10 56 A 45 45 0 0 1 100 56"
            fill="none"
            stroke="url(#confTimerGrad)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-300"
          />
        </svg>
        <span
          className={`font-mono font-semibold tabular-nums text-slate-800 -mt-7 ${
            compact ? 'text-xl' : 'text-base'
          }`}
        >
          {formatClock(timerSeconds)}
        </span>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleToggleTimer}
            title={timerRunning ? 'Pause timer' : 'Start timer'}
            className={`p-1 rounded border transition-colors ${
              timerRunning
                ? 'border-blue-300 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {timerRunning ? (
              <Pause className="w-2.5 h-2.5" />
            ) : (
              <Play className="w-2.5 h-2.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleStopResetTimer}
            title="Stop and reset"
            className="p-1 rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          >
            <Square className="w-2.5 h-2.5" />
          </button>
        </div>
        <button
          type="button"
          onClick={handleAddMinute}
          className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[10px] font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
        >
          + 1 min
        </button>
      </div>
    </div>
  );

  const totalNotes = notes.length;

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden relative">
      {/* Top Confluence Whiteboard Toolbar (hidden in screenshotMode) */}
      {!screenshotMode && (
        <div className="shrink-0 px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Confluence Dashboard
            </h1>
            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap hidden sm:inline">
              {totalNotes} sticky notes · {project.sprint.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Toggle Helpful tips */}
            <button
              type="button"
              onClick={() => setTipsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title={tipsOpen ? 'Hide Helpful tips' : 'Show Helpful tips'}
            >
              {tipsOpen ? (
                <PanelLeftClose className="w-3.5 h-3.5 text-slate-500" />
              ) : (
                <PanelLeftOpen className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span className="hidden lg:inline">Tips</span>
            </button>

            <div className="h-5 w-px bg-slate-200 mx-0.5" />

            {/* Select / Hand tools */}
            <div className="inline-flex rounded-md border border-slate-200 overflow-hidden bg-slate-50/70">
              <button
                type="button"
                onClick={() => setToolMode('select')}
                title="Select tool (V)"
                className={`p-1.5 transition-colors ${
                  toolMode === 'select'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <MousePointer2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setToolMode('hand')}
                title="Hand pan tool (H)"
                className={`p-1.5 transition-colors ${
                  toolMode === 'hand'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Stamp Picker */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setStampMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                  toolMode === 'thumbs-up' ||
                  toolMode === 'heart' ||
                  toolMode === 'party'
                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                title="Pick a stamp to place on sticky notes"
              >
                <span>
                  {toolMode === 'thumbs-up' ||
                  toolMode === 'heart' ||
                  toolMode === 'party'
                    ? STAMP_META[toolMode].emoji
                    : '👍'}
                </span>
                <span className="hidden sm:inline">Stamps</span>
              </button>
              {stampMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-lg border border-slate-200 bg-white shadow-lg p-1.5 z-40">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Click a note to stamp
                  </div>
                  {(Object.keys(STAMP_META) as ConfluenceStamp[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setToolMode(toolMode === s ? 'select' : s);
                        setStampMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs ${
                        toolMode === s
                          ? 'bg-blue-50 text-blue-800 font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>{STAMP_META[s].emoji}</span>
                        <span>{STAMP_META[s].label}</span>
                      </span>
                      {toolMode === s && (
                        <span className="text-[10px] text-blue-600">Active</span>
                      )}
                    </button>
                  ))}
                  {toolMode !== 'select' && toolMode !== 'hand' && (
                    <button
                      type="button"
                      onClick={() => {
                        setToolMode('select');
                        setStampMenuOpen(false);
                      }}
                      className="w-full mt-1 pt-1 border-t border-slate-100 px-2 py-1 text-left text-[11px] text-slate-500 hover:text-slate-900"
                    >
                      Exit stamp mode
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Timer Pill Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setFloatingTimerOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono font-medium tabular-nums transition-colors ${
                  timerRunning
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                title="Open floating timer"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    timerRunning ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                  }`}
                />
                <span>{formatClock(timerSeconds)}</span>
              </button>
              {floatingTimerOpen && (
                <div className="absolute right-0 mt-1.5 z-40">
                  {renderTimerCard(true)}
                </div>
              )}
            </div>

            {/* Zoom Controls */}
            <div className="hidden md:inline-flex items-center rounded-md border border-slate-200 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))}
                title="Zoom out"
                className="p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                title="Reset zoom & pan"
                className="px-1.5 text-[11px] font-mono tabular-nums text-slate-700 hover:text-slate-900"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
                title="Zoom in"
                className="p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {/* Add note */}
            <button
              type="button"
              onClick={() => {
                setAddingColumn('todo');
                setNewNoteText('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add note</span>
            </button>

            {/* More menu (...) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-label="More board options"
                className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {moreMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 rounded-lg border border-slate-200 bg-white shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShortcutsOpen(true);
                      setMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <Keyboard className="w-3.5 h-3.5 text-slate-500" />
                      Keyboard shortcuts
                    </span>
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                      ?
                    </kbd>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSyncFromKanban();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    Sync stories from Kanban
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllStamps();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <X className="w-3.5 h-3.5 text-slate-500" />
                    Clear all stamps
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleResetView();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    Reset canvas view
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      onToggleScreenshotMode();
                      setMoreMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    {screenshotMode ? (
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    Clean View
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Gridded Whiteboard Canvas */}
      <div
        ref={canvasRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
        onContextMenu={(e) => {
          // Allow right-click dragging without triggering browser menu
          e.preventDefault();
        }}
        onClick={() => {
          setMoreMenuOpen(false);
          setStampMenuOpen(false);
          setSelectedNoteId(null);
        }}
        className={`flex-1 min-h-0 overflow-auto relative bg-white ${
          isPanning
            ? 'cursor-grabbing select-none'
            : toolMode === 'hand'
              ? 'cursor-grab select-none'
              : toolMode === 'thumbs-up' ||
                  toolMode === 'heart' ||
                  toolMode === 'party'
                ? 'cursor-crosshair'
                : 'cursor-default'
        }`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(226, 232, 240, 0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(226, 232, 240, 0.55) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        <div
          className="min-w-max p-6 flex items-start gap-6 transition-transform duration-75 origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* Left "Helpful tips" Panel */}
          {tipsOpen && (
            <aside className="w-[310px] shrink-0 rounded-md border border-slate-200 bg-white shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Helpful tips
                </h2>
                {!screenshotMode && (
                  <button
                    type="button"
                    onClick={() => setTipsOpen(false)}
                    title="Collapse tips"
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Tip 1: Keyboard shortcuts */}
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="w-full text-left flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                    Keyboard shortcuts
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Access a full list of keyboard shortcuts by clicking on the
                    more menu icon in the top right corner.
                  </p>
                </div>
                <div className="shrink-0 w-24 pt-1 flex flex-col items-end gap-1">
                  <span className="inline-flex items-center justify-center w-6 h-5 rounded bg-blue-50 text-blue-600 border border-blue-200">
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </span>
                  <div className="w-full flex items-center justify-between px-2 py-1.5 rounded bg-white border border-slate-200 shadow-sm">
                    <div className="w-10 h-1 rounded-full bg-slate-200" />
                    <span className="text-[9px] font-mono text-slate-500">
                      ⌘/
                    </span>
                  </div>
                </div>
              </button>

              {/* Tip 2: Move around */}
              <button
                type="button"
                onClick={() =>
                  setToolMode((m) => (m === 'hand' ? 'select' : 'hand'))
                }
                className="w-full text-left flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                    Move around
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Hold right-click and move your cursor to pan around with the
                    hand tool.
                  </p>
                </div>
                <div className="shrink-0 flex items-center -space-x-2 pt-1 pr-2">
                  <span className="w-8 h-8 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-600">
                    <MousePointer2 className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className={`w-8 h-8 mt-4 rounded-full border shadow-sm flex items-center justify-center transition-colors ${
                      toolMode === 'hand'
                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Tip 3: Right-click menu */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900">
                    Right-click menu
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Lock, copy, paste and more by right-clicking on objects.
                  </p>
                </div>
                <div className="shrink-0 w-24 rounded border border-slate-200 bg-white shadow-sm p-1.5 space-y-1">
                  <div className="h-1.5 w-12 rounded-full bg-slate-200" />
                  <div className="h-1.5 w-14 rounded-full bg-slate-100" />
                  <div className="flex items-center justify-between bg-slate-100 rounded px-1 py-0.5">
                    <div className="h-1.5 w-10 rounded-full bg-slate-300" />
                    <div className="w-2 h-2 rounded-sm bg-slate-300" />
                  </div>
                  <div className="h-1.5 w-11 rounded-full bg-slate-100" />
                  <div className="h-1.5 w-9 rounded-full bg-slate-200" />
                </div>
              </div>

              {/* Tip 4: Stamps */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900">Stamps</div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Use stamps to communicate and show others what ideas you
                    like.
                  </p>
                </div>
                <div className="shrink-0 flex flex-wrap items-center justify-center gap-1 w-24 pt-0.5">
                  {(Object.keys(STAMP_META) as ConfluenceStamp[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setToolMode((m) => (m === s ? 'select' : s))
                      }
                      title={`Stamp tool: ${STAMP_META[s].label}`}
                      className={`w-9 h-9 rounded-full text-lg flex items-center justify-center transition-transform hover:scale-110 ${
                        toolMode === s
                          ? 'bg-blue-50 ring-2 ring-blue-400 shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100'
                      }`}
                    >
                      {STAMP_META[s].emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tip 5: Timer (live interactive rainbow widget!) */}
              <div className="flex items-start justify-between gap-3 pt-1">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900">Timer</div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    Track time and manage group sessions with the timer.
                  </p>
                </div>
                {renderTimerCard(false)}
              </div>
            </aside>
          )}

          {/* 5 Color-Coded Confluence Whiteboard Columns */}
          <div className="flex items-start gap-4 pt-3">
            {CONFLUENCE_COLUMNS.map((col) => {
              const colNotes = notes.filter((n) => n.column === col.id);
              const isDropTarget = dropColumn === col.id;
              return (
                <section
                  key={col.id}
                  onContextMenu={(e) => handleColumnContextMenu(e, col.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dropColumn !== col.id) setDropColumn(col.id);
                  }}
                  onDragLeave={() => {
                    if (dropColumn === col.id) setDropColumn(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDropColumn(null);
                    const id =
                      draggedNoteId || e.dataTransfer.getData('text/plain');
                    if (id) {
                      const found = notes.find((n) => n.id === id);
                      if (found && !found.locked) {
                        onMoveNote(id, col.id);
                      } else if (found?.locked) {
                        onNotify('Unlock this sticky note before moving it');
                      }
                    }
                    setDraggedNoteId(null);
                  }}
                  className="relative w-[224px] shrink-0"
                >
                  {/* Top-left solid label tab sitting above border */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-t rounded-b-sm text-[11px] font-bold tracking-tight ${col.tabBg} ${col.tabText}`}
                    >
                      <span>{col.label}</span>
                      <span className="opacity-70 font-mono tabular-nums text-[10px]">
                        {colNotes.length}
                      </span>
                    </span>
                    {!screenshotMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingColumn(col.id);
                          setNewNoteText('');
                        }}
                        title={`Add sticky note to ${col.label}`}
                        className="p-0.5 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Tinted Column Body */}
                  <div
                    className={`min-h-[430px] rounded-sm border p-3 transition-shadow ${col.panelBg} ${col.panelBorder} ${
                      isDropTarget ? 'ring-2 ring-blue-400 ring-offset-1' : ''
                    }`}
                  >
                    <div className="grid grid-cols-2 gap-3 content-start">
                      {colNotes.map((note) => {
                        const isSelected = selectedNoteId === note.id;
                        const isEditing = editingNoteId === note.id;
                        const stampEntries = note.stamps
                          ? (Object.entries(note.stamps) as [
                              ConfluenceStamp,
                              number,
                            ][]).filter(([, count]) => count > 0)
                          : [];

                        return (
                          <div
                            key={note.id}
                            draggable={!note.locked && !isEditing}
                            onDragStart={(e) => {
                              if (note.locked) {
                                e.preventDefault();
                                return;
                              }
                              setDraggedNoteId(note.id);
                              e.dataTransfer.setData('text/plain', note.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggedNoteId(null);
                              setDropColumn(null);
                            }}
                            onClick={(e) => handleNoteClick(e, note)}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              startEditingNote(note);
                            }}
                            onContextMenu={(e) => handleNoteContextMenu(e, note)}
                            className={`relative aspect-square rounded-[2px] border p-2 shadow-[0_2px_4px_rgba(15,23,42,0.08)] flex flex-col justify-between transition-all ${col.noteBg} ${col.noteBorder} ${col.noteHover} ${
                              isSelected
                                ? 'ring-2 ring-blue-600 shadow-md'
                                : ''
                            } ${
                              draggedNoteId === note.id ? 'opacity-40' : ''
                            } ${
                              note.locked
                                ? 'cursor-default'
                                : toolMode === 'hand'
                                  ? 'cursor-grab'
                                  : 'cursor-pointer'
                            }`}
                          >
                            {/* Lock badge */}
                            {note.locked && (
                              <span
                                title="Locked — right-click to unlock"
                                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-white border border-slate-300 shadow-sm flex items-center justify-center text-slate-600"
                              >
                                <Lock className="w-2.5 h-2.5" />
                              </span>
                            )}

                            {/* Note body / inline editor */}
                            {isEditing ? (
                              <textarea
                                autoFocus
                                value={editingDraft}
                                onChange={(e) => setEditingDraft(e.target.value)}
                                onBlur={commitEditingNote}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    commitEditingNote();
                                  }
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className={`w-full h-full resize-none bg-transparent text-[10px] leading-snug font-medium focus:outline-none ${col.noteText}`}
                              />
                            ) : (
                              <p
                                className={`text-[10px] leading-snug font-medium break-words line-clamp-4 ${col.noteText}`}
                              >
                                {note.text}
                              </p>
                            )}

                            {/* Bottom stamps row */}
                            {!isEditing && stampEntries.length > 0 && (
                              <div className="flex flex-wrap items-center gap-0.5 pt-1">
                                {stampEntries.map(([stamp, count]) => (
                                  <button
                                    key={stamp}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleStamp(note.id, stamp);
                                    }}
                                    title={`${STAMP_META[stamp].label} (click to add)`}
                                    className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded-full bg-white/80 text-[9px] font-mono font-semibold text-slate-700 shadow-sm hover:bg-white"
                                  >
                                    <span>{STAMP_META[stamp].emoji}</span>
                                    <span>{count}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Inline New Sticky Note Input */}
                      {addingColumn === col.id && !screenshotMode && (
                        <div
                          className={`aspect-square rounded-[2px] border-2 border-dashed border-slate-500 p-2 flex flex-col justify-between ${col.noteBg}`}
                        >
                          <textarea
                            autoFocus
                            value={newNoteText}
                            onChange={(e) => setNewNoteText(e.target.value)}
                            placeholder="Write note…"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmitNewNote(col.id);
                              } else if (e.key === 'Escape') {
                                setAddingColumn(null);
                              }
                            }}
                            className={`w-full flex-1 resize-none bg-transparent text-[10px] leading-snug font-medium placeholder:text-slate-500 focus:outline-none ${col.noteText}`}
                          />
                          <div className="flex items-center justify-end gap-1 pt-1">
                            <button
                              type="button"
                              onClick={() => setAddingColumn(null)}
                              className="px-1.5 py-0.5 text-[9px] rounded bg-white/70 text-slate-700 hover:bg-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSubmitNewNote(col.id)}
                              className="px-1.5 py-0.5 text-[9px] rounded bg-slate-900 text-white hover:bg-slate-800"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {colNotes.length === 0 && addingColumn !== col.id && (
                      <div className="h-32 flex items-center justify-center text-[11px] text-slate-400">
                        Drop sticky note here
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-52 rounded-lg border border-slate-200 bg-white shadow-xl py-1.5 text-xs text-slate-700"
        >
          {contextNote ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onUpdateNote(contextNote.id, { locked: !contextNote.locked });
                  onNotify(
                    contextNote.locked ? 'Sticky note unlocked' : 'Sticky note locked'
                  );
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-100"
              >
                {contextNote.locked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-slate-500" />
                    Unlock object
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-slate-500" />
                    Lock object
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  startEditingNote(contextNote);
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-100"
              >
                <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                Edit text
              </button>
              <button
                type="button"
                onClick={() => {
                  setCopiedNote(contextNote);
                  onNotify('Sticky note copied');
                  setContextMenu(null);
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100"
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardCopy className="w-3.5 h-3.5 text-slate-500" />
                  Copy
                </span>
                <kbd className="text-[10px] font-mono text-slate-400">⌘C</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateNote(contextNote, contextNote.column);
                  setContextMenu(null);
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-100"
              >
                <span className="flex items-center gap-2.5">
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  Duplicate
                </span>
                <kbd className="text-[10px] font-mono text-slate-400">⌘D</kbd>
              </button>

              {/* Quick stamps row */}
              <div className="my-1 border-t border-slate-100 px-3 pt-1.5 pb-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Add stamp
                </div>
                <div className="flex items-center gap-1.5">
                  {(Object.keys(STAMP_META) as ConfluenceStamp[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        onToggleStamp(contextNote.id, s);
                        setContextMenu(null);
                      }}
                      className="px-2 py-1 rounded bg-slate-50 border border-slate-200 hover:bg-slate-100 text-sm"
                    >
                      {STAMP_META[s].emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Move to column */}
              {!contextNote.locked && (
                <div className="my-1 border-t border-slate-100 px-3 pt-1.5 pb-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Move to
                  </div>
                  <div className="space-y-0.5">
                    {CONFLUENCE_COLUMNS.filter(
                      (c) => c.id !== contextNote.column
                    ).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onMoveNote(contextNote.id, c.id);
                          setContextMenu(null);
                        }}
                        className="w-full flex items-center gap-2 px-1.5 py-1 rounded hover:bg-slate-100 text-[11px]"
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${c.tabBg}`}
                        />
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                disabled={contextNote.locked}
                onClick={() => {
                  onDeleteNote(contextNote.id);
                  if (selectedNoteId === contextNote.id) {
                    setSelectedNoteId(null);
                  }
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete note
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setAddingColumn(contextMenu.column);
                  setNewNoteText('');
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-100"
              >
                <Plus className="w-3.5 h-3.5 text-slate-500" />
                Add sticky note here
              </button>
              <button
                type="button"
                disabled={!copiedNote}
                onClick={() => {
                  if (copiedNote) {
                    onDuplicateNote(copiedNote, contextMenu.column);
                  }
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-slate-500" />
                Paste sticky note
              </button>
            </>
          )}
        </div>
      )}

      {/* Active stamp tool indicator chip */}
      {(toolMode === 'thumbs-up' ||
        toolMode === 'heart' ||
        toolMode === 'party') &&
        !screenshotMode && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-medium shadow-lg">
            <span>
              {STAMP_META[toolMode].emoji} Click any sticky note to stamp
            </span>
            <button
              type="button"
              onClick={() => setToolMode('select')}
              className="ml-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px]"
            >
              Done
            </button>
          </div>
        )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-slate-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Keyboard shortcuts
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
              {SHORTCUTS_LIST.map((item) => (
                <div
                  key={item.keys}
                  className="py-2 flex items-center justify-between gap-4 text-xs"
                >
                  <span className="text-slate-700">{item.desc}</span>
                  <kbd className="shrink-0 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 font-mono text-[11px] font-medium text-slate-700">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
