import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  Download,
  FileDown,
  FileSpreadsheet,
  Layers,
  Lightbulb,
  Moon,
  Plus,
  Printer,
  Search,
  Settings,
  Sun,
  Table2,
  Upload,
  Zap,
} from 'lucide-react';
import { ProjectState, RoadmapIdea, UserStory, WorkspaceView } from '../types/agile';
import { getIssueKey, IssueTypeIcon } from './IssueMetaIcons';

export interface CommandPaletteNavItem {
  id: WorkspaceView;
  label: string;
  subtitle: string;
  group: string;
  icon: React.FC<{ className?: string }>;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  project: ProjectState;
  navItems: CommandPaletteNavItem[];
  darkMode: boolean;
  onNavigateView: (view: WorkspaceView) => void;
  onNavigateJiraSection: (section: string) => void;
  onSelectStory: (story: UserStory) => void;
  onCreateStory: () => void;
  onToggleDarkMode: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onExportCsv: () => void;
  onPrintReport: () => void;
  onDownloadExecutivePdf?: () => void;
  onOpenSettings: () => void;
}

const JIRA_QUICK_SECTIONS: {
  id: string;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'discovery', label: 'Jira · Product Discovery', subtitle: 'All ideas, roadmap & opportunity tree', icon: Lightbulb },
  { id: 'list', label: 'Jira · List View (Bulk Edit)', subtitle: 'Inline editing & batch actions', icon: Table2 },
  { id: 'calendar', label: 'Jira · Calendar', subtitle: 'Sprint dates & releases', icon: Calendar },
  { id: 'automation', label: 'Jira · Automation Rules', subtitle: 'Live WHEN / IF / THEN triggers', icon: Zap },
  { id: 'reports', label: 'Jira · Agile Reports', subtitle: 'Velocity, burnup & summary charts', icon: BarChart3 },
  { id: 'analytics', label: 'Jira · Sprint Analytics', subtitle: 'Velocity trends, CFD & replay simulator', icon: Activity },
  { id: 'backlog', label: 'Jira · Backlog', subtitle: 'Epics, sprint commitment & grooming', icon: Layers },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  project,
  navItems,
  darkMode,
  onNavigateView,
  onNavigateJiraSection,
  onSelectStory,
  onCreateStory,
  onToggleDarkMode,
  onExportJson,
  onImportJson,
  onExportCsv,
  onPrintReport,
  onDownloadExecutivePdf,
  onOpenSettings,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const actions = useMemo(
    () => [
      {
        id: 'act-create',
        label: 'Create new story in backlog',
        subtitle: 'Quick action',
        icon: Plus,
        run: onCreateStory,
      },
      {
        id: 'act-theme',
        label: darkMode ? 'Switch to light mode' : 'Switch to dark mode',
        subtitle: 'Appearance',
        icon: darkMode ? Sun : Moon,
        run: onToggleDarkMode,
      },
      ...(onDownloadExecutivePdf
        ? [
            {
              id: 'act-exec-pdf',
              label: 'Download Executive Summary PDF',
              subtitle: 'Sprint goals, burndown chart & risk matrix',
              icon: FileDown,
              run: onDownloadExecutivePdf,
            },
          ]
        : []),
      {
        id: 'act-print',
        label: 'Print executive project report (PDF)',
        subtitle: 'Export',
        icon: Printer,
        run: onPrintReport,
      },
      {
        id: 'act-csv',
        label: 'Export stories to CSV spreadsheet',
        subtitle: 'Export',
        icon: FileSpreadsheet,
        run: onExportCsv,
      },
      {
        id: 'act-json-export',
        label: 'Download full JSON backup',
        subtitle: 'Backup & restore',
        icon: Download,
        run: onExportJson,
      },
      {
        id: 'act-json-import',
        label: 'Restore from JSON backup file',
        subtitle: 'Backup & restore',
        icon: Upload,
        run: onImportJson,
      },
      {
        id: 'act-settings',
        label: 'Open Sprint & Profile Settings',
        subtitle: 'Workspace',
        icon: Settings,
        run: onOpenSettings,
      },
    ],
    [
      darkMode,
      onCreateStory,
      onExportCsv,
      onExportJson,
      onImportJson,
      onOpenSettings,
      onDownloadExecutivePdf,
      onPrintReport,
      onToggleDarkMode,
    ]
  );

  const flatResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: {
      id: string;
      category: string;
      label: string;
      subtitle: string;
      icon?: React.FC<{ className?: string }>;
      story?: UserStory;
      idea?: RoadmapIdea;
      run: () => void;
    }[] = [];

    const match = (text: string) => !q || text.toLowerCase().includes(q);

    actions.forEach((a) => {
      if (match(`${a.label} ${a.subtitle}`)) {
        list.push({
          id: a.id,
          category: 'Actions',
          label: a.label,
          subtitle: a.subtitle,
          icon: a.icon,
          run: () => {
            a.run();
            onClose();
          },
        });
      }
    });

    navItems.forEach((item) => {
      if (match(`${item.label} ${item.subtitle} ${item.group}`)) {
        list.push({
          id: `nav-${item.id}`,
          category: 'Views',
          label: item.label,
          subtitle: `${item.group} · ${item.subtitle}`,
          icon: item.icon,
          run: () => {
            onNavigateView(item.id);
            onClose();
          },
        });
      }
    });

    JIRA_QUICK_SECTIONS.forEach((sec) => {
      if (match(`${sec.label} ${sec.subtitle}`)) {
        list.push({
          id: `jira-${sec.id}`,
          category: 'Jira Software',
          label: sec.label,
          subtitle: sec.subtitle,
          icon: sec.icon,
          run: () => {
            onNavigateJiraSection(sec.id);
            onClose();
          },
        });
      }
    });

    const storyHits = project.stories
      .filter((s) => {
        const key = getIssueKey(project.repoName, s.number);
        return match(`${key} ${s.title} ${s.assignee ?? ''} ${s.labels.join(' ')}`);
      })
      .slice(0, q ? 8 : 4);

    storyHits.forEach((s) => {
      list.push({
        id: `story-${s.id}`,
        category: 'Stories',
        label: s.title,
        subtitle: `${getIssueKey(project.repoName, s.number)} · ${s.column} · ${s.estimate ?? 0} pts`,
        story: s,
        run: () => {
          onSelectStory(s);
          onClose();
        },
      });
    });

    if (q) {
      (project.roadmapIdeas ?? [])
        .filter((i) => match(`${i.title} ${i.notes ?? ''}`))
        .slice(0, 4)
        .forEach((idea) => {
          list.push({
            id: `idea-${idea.id}`,
            category: 'Discovery Ideas',
            label: idea.title,
            subtitle: `${idea.horizon} · score ${idea.priorityScore}`,
            icon: Lightbulb,
            idea,
            run: () => {
              onNavigateJiraSection('discovery');
              onClose();
            },
          });
        });
    }

    return list;
  }, [
    query,
    actions,
    navItems,
    project.stories,
    project.roadmapIdeas,
    project.repoName,
    onClose,
    onNavigateView,
    onNavigateJiraSection,
    onSelectStory,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          flatResults.length > 0 ? (prev + 1) % flatResults.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          flatResults.length > 0
            ? (prev - 1 + flatResults.length) % flatResults.length
            : 0
        );
      } else if (e.key === 'Enter' && flatResults[selectedIndex]) {
        e.preventDefault();
        flatResults[selectedIndex].run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, flatResults, selectedIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[10vh] px-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a view, Jira tool, story, or action..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-slate-200 text-slate-500 bg-slate-50">
            ESC
          </kbd>
        </div>

        <div className="max-h-[58vh] overflow-y-auto py-2">
          {flatResults.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              No matching views, stories, or actions.
            </div>
          ) : (
            flatResults.map((item, idx) => {
              const Icon = item.icon;
              const showHeader =
                idx === 0 || flatResults[idx - 1].category !== item.category;
              const isSelected = idx === selectedIndex;

              return (
                <React.Fragment key={item.id}>
                  {showHeader && (
                    <div className="px-4 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {item.category}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={item.run}
                    className={`w-full px-4 py-2 flex items-center gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-5 h-5 flex items-center justify-center shrink-0">
                      {item.story ? (
                        <IssueTypeIcon type={item.story.issueType} />
                      ) : Icon ? (
                        <Icon
                          className={`w-4 h-4 ${
                            isSelected ? 'text-blue-600' : 'text-slate-400'
                          }`}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
          <span>Use ↑↓ to navigate, Enter to select</span>
          <span className="font-mono">{flatResults.length} results</span>
        </div>
      </div>
    </div>
  );
};
