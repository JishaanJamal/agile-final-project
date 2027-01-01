import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Boxes,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FileCode2,
  FileDown,
  Kanban,
  Layers,
  LayoutGrid,
  Lock,
  Menu,
  MessageSquareText,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Sun,
  Tag,
  Target,
  Timer,
  TrendingDown,
  Users,
  X,
} from 'lucide-react';
import { AdminDocsVaultView } from './components/AdminDocsVaultView';
import { BacklogView } from './components/BacklogView';
import { BurndownView } from './components/BurndownView';
import { CommandPalette } from './components/CommandPalette';
import { CompleteSprintModal } from './components/CompleteSprintModal';
import { ConfluenceDashboard } from './components/ConfluenceDashboard';
import { DailyStandupTimer } from './components/DailyStandupTimer';
import { DevPracticesView } from './components/DevPracticesView';
import { IssuesNavigatorView } from './components/IssuesNavigatorView';
import { AutomationRule } from './components/JiraExtendedViews';
import { JiraSectionId, JiraSoftwareHub } from './components/JiraSoftwareHub';
import { KanbanBoard } from './components/KanbanBoard';
import { PrivacyComplianceView } from './components/PrivacyComplianceView';
import { ProductRolesView } from './components/ProductRolesView';
import { ProductTriadsView } from './components/ProductTriadsView';
import { ReleasesView } from './components/ReleasesView';
import { ReportsView } from './components/ReportsView';
import { RetrospectiveView } from './components/RetrospectiveView';
import { RoadmapView } from './components/RoadmapView';
import { SafePiPlanningView } from './components/SafePiPlanningView';
import { SprintAnalyticsView } from './components/SprintAnalyticsView';
import { SprintCapacityCalculator } from './components/SprintCapacityCalculator';
import { SprintPlanningView } from './components/SprintPlanningView';
import { StoryDrawer } from './components/StoryDrawer';
import { SubmissionAuditView } from './components/SubmissionAuditView';
import { TeamPhasesView } from './components/TeamPhasesView';
import { TemplateStudio } from './components/TemplateStudio';
import { WorkspaceSettingsModal } from './components/WorkspaceSettingsModal';
import {
  AVATAR_ASSET_PATH,
  DEFAULT_CONFLUENCE_NOTES,
  DEFAULT_DEPLOYMENTS,
  DEFAULT_DISCOVERY_COMMENTS,
  DEFAULT_EPICS,
  DEFAULT_HISTORICAL_SPRINTS,
  DEFAULT_INCIDENTS,
  DEFAULT_JIRA_COMPONENTS,
  DEFAULT_RELEASE_VERSIONS,
  DEFAULT_RETRO_ITEMS,
  DEFAULT_ROADMAP_IDEAS,
  DEFAULT_SECURITY_ITEMS,
  DEFAULT_VERSIONS,
  DEFAULT_WIP_LIMITS,
  createDefaultProjectState,
} from './data/defaultProject';
import {
  ColumnId,
  ConfluenceColumnId,
  ConfluenceStamp,
  ConfluenceStickyNote,
  Epic,
  ExportFormat,
  HistoricalSprint,
  LabelDefinition,
  ProjectState,
  ReleaseVersion,
  RetroCategory,
  RetroItem,
  RoadmapIdea,
  SprintPlanStageId,
  TaskLens,
  TeamPhaseId,
  UserStory,
  WorkspaceView,
} from './types/agile';
import {
  exportBurndownScreenshot,
  exportKanbanBoardScreenshot,
} from './utils/exportScreenshots';
import { downloadExecutiveSummaryPdf } from './utils/executivePdf';
import {
  downloadProjectJson,
  downloadStoriesCsv,
  parseProjectJsonBackup,
  parseStoriesCsvImport,
  printFullProjectReport,
} from './utils/projectExport';
import { auditProjectRubric } from './utils/rubricAudit';
import { safeJsonParse } from './utils/security';

const STORAGE_KEY = 'agile-kanban-submission-studio-v1';

function loadInitialProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProjectState();
    const parsed = safeJsonParse<ProjectState | null>(raw, null);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.stories) || !parsed.sprint) {
      return createDefaultProjectState();
    }
    const isOldDefault =
      parsed.displayName === 'Alex Rivera' &&
      parsed.githubUsername === 'alex-rivera';

    const normalizedStories = isOldDefault
      ? parsed.stories.map((s) => ({
          ...s,
          assignee: s.assignee === 'alex-rivera' ? 'jamal-ahmed' : s.assignee,
        }))
      : parsed.stories;

    return {
      ...parsed,
      displayName: isOldDefault ? 'Jamal Ahmed' : parsed.displayName,
      githubUsername: isOldDefault ? 'jamal-ahmed' : parsed.githubUsername,
      submittedRepoUrl: isOldDefault
        ? parsed.submittedRepoUrl.replace('/alex-rivera/', '/jamal-ahmed/')
        : parsed.submittedRepoUrl,
      stories: normalizedStories,
      epics: Array.isArray(parsed.epics)
        ? parsed.epics
        : DEFAULT_EPICS.map((e) => ({ ...e })),
      versions: Array.isArray(parsed.versions)
        ? parsed.versions
        : [...DEFAULT_VERSIONS],
      historicalSprints: Array.isArray(parsed.historicalSprints)
        ? parsed.historicalSprints
        : DEFAULT_HISTORICAL_SPRINTS.map((s) => ({ ...s })),
      retrospectiveItems: Array.isArray(parsed.retrospectiveItems)
        ? parsed.retrospectiveItems
        : DEFAULT_RETRO_ITEMS.map((item) => ({ ...item })),
      confluenceNotes: Array.isArray(parsed.confluenceNotes)
        ? parsed.confluenceNotes
        : DEFAULT_CONFLUENCE_NOTES.map((n) => ({
            ...n,
            stamps: n.stamps ? { ...n.stamps } : undefined,
          })),
      teamPhase: parsed.teamPhase ?? 'norming',
      teamPhaseNotes: parsed.teamPhaseNotes ?? {},
      wipLimits:
        parsed.wipLimits && typeof parsed.wipLimits === 'object'
          ? parsed.wipLimits
          : { ...DEFAULT_WIP_LIMITS },
      sprintPlanningNotes: parsed.sprintPlanningNotes ?? {},
      sprintPlanningChecks: parsed.sprintPlanningChecks ?? {},
      roadmapIdeas: Array.isArray(parsed.roadmapIdeas)
        ? parsed.roadmapIdeas
        : DEFAULT_ROADMAP_IDEAS.map((i) => ({ ...i })),
      releaseVersions: Array.isArray(parsed.releaseVersions)
        ? parsed.releaseVersions
        : DEFAULT_RELEASE_VERSIONS.map((v) => ({ ...v })),
      jiraComponents: Array.isArray(parsed.jiraComponents)
        ? parsed.jiraComponents
        : DEFAULT_JIRA_COMPONENTS.map((c) => ({ ...c })),
      deployments: Array.isArray(parsed.deployments)
        ? parsed.deployments
        : DEFAULT_DEPLOYMENTS.map((d) => ({ ...d })),
      incidents: Array.isArray(parsed.incidents)
        ? parsed.incidents
        : DEFAULT_INCIDENTS.map((i) => ({ ...i })),
      securityItems: Array.isArray(parsed.securityItems)
        ? parsed.securityItems
        : DEFAULT_SECURITY_ITEMS.map((s) => ({ ...s })),
      productDiscoveryPublished: Boolean(parsed.productDiscoveryPublished),
      productDiscoveryComments: Array.isArray(parsed.productDiscoveryComments)
        ? parsed.productDiscoveryComments
        : DEFAULT_DISCOVERY_COMMENTS.map((c) => ({ ...c })),
      avatarUrl: (() => {
        const OLD_DEFAULT =
          '/src/assets/images/assignee_avatar_portrait_1797093327410.jpg';
        const MIGRATION_KEY = 'agile-admin-avatar-migrated-v1';
        try {
          if (localStorage.getItem(MIGRATION_KEY) !== '1') {
            localStorage.setItem(MIGRATION_KEY, '1');
            return AVATAR_ASSET_PATH;
          }
        } catch {
          // ignore storage errors
        }
        if (!parsed.avatarUrl || parsed.avatarUrl === OLD_DEFAULT) {
          return AVATAR_ASSET_PATH;
        }
        return parsed.avatarUrl;
      })(),
      exportedProofs: parsed.exportedProofs ?? {},
    };
  } catch {
    return createDefaultProjectState();
  }
}

const NAV_ITEMS: {
  id: WorkspaceView;
  label: string;
  subtitle: string;
  group: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'jira',
    label: 'Jira Software',
    subtitle: 'Full Suite · Plans, Ops & Discovery',
    group: 'Workspace & Delivery',
    icon: Layers,
  },
  {
    id: 'board',
    label: 'Kanban Board',
    subtitle: 'Tasks 1, 2, 4, 5, 6, 7, 8',
    group: 'Workspace & Delivery',
    icon: Kanban,
  },
  {
    id: 'template',
    label: 'Issue Template',
    subtitle: 'Task 3 · user-story.md',
    group: 'Workspace & Delivery',
    icon: FileCode2,
  },
  {
    id: 'burndown',
    label: 'Burndown Chart',
    subtitle: 'Task 9 · Sprint Progress',
    group: 'Workspace & Delivery',
    icon: TrendingDown,
  },
  {
    id: 'analytics',
    label: 'Sprint Analytics',
    subtitle: 'Velocity, CFD & Replay',
    group: 'Workspace & Delivery',
    icon: Activity,
  },
  {
    id: 'capacity',
    label: 'Capacity Calculator',
    subtitle: 'PTO, Holidays & Meetings',
    group: 'Workspace & Delivery',
    icon: Calculator,
  },
  {
    id: 'confluence',
    label: 'Confluence Dashboard',
    subtitle: 'Whiteboard & Sticky Notes',
    group: 'Agile Ceremonies',
    icon: LayoutGrid,
  },
  {
    id: 'standup',
    label: 'Daily Standup',
    subtitle: '15m Timer & Speaker Picker',
    group: 'Agile Ceremonies',
    icon: Timer,
  },
  {
    id: 'sprint-planning',
    label: 'Sprint Planning',
    subtitle: 'Inputs, Loop & Outputs',
    group: 'Agile Ceremonies',
    icon: RefreshCcw,
  },
  {
    id: 'retrospective',
    label: 'Sprint Retrospective',
    subtitle: 'Start, Stop, Continue',
    group: 'Agile Ceremonies',
    icon: MessageSquareText,
  },
  {
    id: 'team-phases',
    label: 'Team Phases',
    subtitle: 'Group Development Cycle',
    group: 'Agile Ceremonies',
    icon: Users,
  },
  {
    id: 'triads',
    label: 'Product Triads',
    subtitle: 'Make, Sell & Operate',
    group: 'Product & Strategy',
    icon: Network,
  },
  {
    id: 'product-roles',
    label: 'PM vs PO & History',
    subtitle: 'Roles & 1931–2001 Timeline',
    group: 'Product & Strategy',
    icon: Compass,
  },
  {
    id: 'dev-practices',
    label: 'Dev Practices',
    subtitle: 'Agile, DevOps, CI/CD & Microservices',
    group: 'Product & Strategy',
    icon: Boxes,
  },
  {
    id: 'safe',
    label: 'SAFe PI Planning',
    subtitle: 'ART, RTE, ROAM & Vote',
    group: 'Product & Strategy',
    icon: Target,
  },
  {
    id: 'audit',
    label: 'Submission Audit',
    subtitle: 'All 9 Tasks · 20 pts',
    group: 'Quality & Submission',
    icon: ClipboardCheck,
  },
  {
    id: 'compliance',
    label: 'Privacy & Acts',
    subtitle: 'DPDP, GDPR, CCPA, ISO & SOC 2',
    group: 'Quality & Submission',
    icon: Scale,
  },
  {
    id: 'admin-docs',
    label: 'Admin Docs (.md)',
    subtitle: 'Admin Only · Jamal Ahmed',
    group: 'Quality & Submission',
    icon: Lock,
  },
];

const NAV_GROUPS = [
  'Workspace & Delivery',
  'Agile Ceremonies',
  'Product & Strategy',
  'Quality & Submission',
] as const;

const VIEW_LABELS: Record<WorkspaceView, string> = {
  jira: 'Jira Software',
  roadmap: 'Product Discovery & Roadmap',
  backlog: 'Backlog',
  'sprint-planning': 'Sprint Planning',
  board: 'Kanban Board',
  issues: 'Issues',
  releases: 'Releases',
  reports: 'Reports',
  confluence: 'Confluence Dashboard',
  standup: 'Daily Standup Timer',
  template: 'Issue Template',
  burndown: 'Burndown Chart',
  analytics: 'Sprint Analytics',
  capacity: 'Sprint Capacity Calculator',
  retrospective: 'Sprint Retrospective',
  'team-phases': 'Phases of Group Development',
  triads: 'Product Triads',
  'product-roles': 'PM vs PO & History',
  'dev-practices': 'Effective Software Development',
  safe: 'SAFe PI Planning',
  audit: 'Submission Audit',
  compliance: 'Privacy & Security Acts',
  'admin-docs': 'Admin Docs (.md) Vault',
};

export default function App() {
  const [project, setProject] = useState<ProjectState>(loadInitialProject);
  const [activeView, setActiveView] = useState<WorkspaceView>('board');
  const [activeLens, setActiveLens] = useState<TaskLens>('none');
  const [selectedStory, setSelectedStory] = useState<UserStory | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [completeSprintOpen, setCompleteSprintOpen] = useState(false);
  const [screenshotMode, setScreenshotMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [headerAvatarError, setHeaderAvatarError] = useState(false);

  useEffect(() => {
    setHeaderAvatarError(false);
  }, [project.avatarUrl]);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [jiraSectionRequest, setJiraSectionRequest] = useState<{
    section: JiraSectionId;
    nonce: number;
  } | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('agile-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [collapsedNavGroups, setCollapsedNavGroups] = useState<
    Record<string, boolean>
  >({});
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('agile-theme-dark') === '1';
    } catch {
      return false;
    }
  });
  const importInputRef = useRef<HTMLInputElement>(null);
  const csvImportInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('agile-theme-dark', darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'agile-sidebar-collapsed',
        sidebarCollapsed ? '1' : '0'
      );
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // Ignore storage quota errors
    }
  }, [project]);

  const audit = useMemo(() => auditProjectRubric(project), [project]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleUpdateCustomLabels = (customLabels: LabelDefinition[]) => {
    setProject((prev) => ({ ...prev, customLabels }));
    showToast('Updated tag labels & colors');
  };

  const handleUpdateStoryInline = (
    storyId: string,
    updates: Partial<UserStory>
  ) => {
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.map((s) =>
        s.id === storyId ? { ...s, ...updates } : s
      ),
    }));
  };

  const handleBulkUpdateStories = (
    storyIds: string[],
    updates: Partial<UserStory>
  ) => {
    const idSet = new Set(storyIds);
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.map((s) => {
        if (!idSet.has(s.id)) return s;
        const nextCompletedDay =
          updates.column === 'done'
            ? s.completedDay ?? prev.sprint.currentDay
            : updates.column
              ? undefined
              : s.completedDay;
        return { ...s, ...updates, completedDay: nextCompletedDay };
      }),
    }));
    showToast(`Updated ${storyIds.length} selected issue(s)`);
  };

  const handleBulkDeleteStories = (storyIds: string[]) => {
    const idSet = new Set(storyIds);
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.filter((s) => !idSet.has(s.id)),
    }));
    showToast(`Deleted ${storyIds.length} selected issue(s)`);
  };

  const handleExecuteAutomationRule = (rule: AutomationRule): number => {
    let updatedCount = 0;
    const actionLower = rule.action.toLowerCase();
    const triggerLower = rule.trigger.toLowerCase();

    setProject((prev) => {
      const nextStories = prev.stories.map((s) => {
        let matches = true;
        if (triggerLower.includes('review/qa')) matches = s.column === 'review-qa';
        else if (triggerLower.includes('done')) matches = s.column === 'done';
        else if (triggerLower.includes('in progress') || triggerLower.includes('scheduled'))
          matches = s.column === 'in-progress';
        else if (triggerLower.includes('created')) matches = s.column === 'product-backlog';

        if (!matches) return s;

        let changed = false;
        const next: UserStory = { ...s };

        if (actionLower.includes('assign') && !next.assignee) {
          next.assignee = prev.githubUsername;
          changed = true;
        }
        if (actionLower.includes('flag') && !next.flagged) {
          next.flagged = true;
          changed = true;
        }
        if (
          actionLower.includes('technical debt') &&
          !next.labels.includes('technical debt')
        ) {
          next.labels = [...next.labels, 'technical debt'];
          changed = true;
        }
        if (triggerLower.includes('done') && next.completedDay == null) {
          next.completedDay = prev.sprint.currentDay;
          changed = true;
        }
        if (actionLower.includes('reviewer') && !next.assignee) {
          next.assignee = prev.githubUsername;
          changed = true;
        }
        if (changed) updatedCount += 1;
        return next;
      });
      return { ...prev, stories: nextStories };
    });

    return updatedCount;
  };

  const handleExportJson = () => {
    downloadProjectJson(project);
    showToast('Downloaded JSON project backup');
  };

  const handleImportJsonTrigger = () => {
    importInputRef.current?.click();
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = parseProjectJsonBackup(String(reader.result ?? ''));
        setProject(result.project);
        if (result.automationRules) {
          try {
            localStorage.setItem(
              'jira-automation-rules-v1',
              JSON.stringify(result.automationRules)
            );
          } catch {
            // ignore
          }
        }
        showToast(`Restored backup "${result.project.repoName}"`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not restore JSON backup'
        );
      } finally {
        if (importInputRef.current) importInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleExportCsv = () => {
    downloadStoriesCsv(project);
    showToast('Exported stories to CSV');
  };

  const handleImportCsvTrigger = () => {
    csvImportInputRef.current?.click();
  };

  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseStoriesCsvImport(
          String(reader.result ?? ''),
          project.stories,
          project.sprint.title,
          project.githubUsername
        );
        setProject((prev) => ({
          ...prev,
          stories: [...prev.stories, ...imported],
        }));
        showToast(`Imported ${imported.length} issue(s) from CSV`);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not import CSV file'
        );
      } finally {
        if (csvImportInputRef.current) csvImportInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handlePrintReport = () => {
    printFullProjectReport(project, audit);
    showToast('Opened printable executive report');
  };

  const handleDownloadExecutivePdf = () => {
    try {
      const filename = downloadExecutiveSummaryPdf(project, audit);
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Could not generate executive PDF report');
    }
  };

  const handleNavigateJiraSection = (section: string) => {
    setActiveView('jira');
    setJiraSectionRequest({
      section: section as JiraSectionId,
      nonce: Date.now(),
    });
  };

  const handleMoveStory = (storyId: string, targetColumn: ColumnId) => {
    const moving = project.stories.find((s) => s.id === storyId);
    if (moving && moving.column !== targetColumn) {
      const limit = (project.wipLimits ?? DEFAULT_WIP_LIMITS)[targetColumn];
      const nextCount =
        project.stories.filter((s) => s.column === targetColumn).length + 1;
      if (limit && limit > 0 && nextCount > limit) {
        showToast(`WIP limit exceeded (${nextCount}/${limit})`);
      }
    }
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.map((s) =>
        s.id === storyId
          ? {
              ...s,
              column: targetColumn,
              completedDay:
                targetColumn === 'done'
                  ? s.completedDay ?? prev.sprint.currentDay
                  : undefined,
            }
          : s
      ),
    }));
  };

  const handleUpdateWipLimit = (columnId: ColumnId, limit: number | null) => {
    setProject((prev) => ({
      ...prev,
      wipLimits: {
        ...(prev.wipLimits ?? DEFAULT_WIP_LIMITS),
        [columnId]: limit,
      },
    }));
  };

  const handleSaveStory = (updated: UserStory) => {
    setProject((prev) => {
      const exists = prev.stories.some((s) => s.id === updated.id);
      return {
        ...prev,
        stories: exists
          ? prev.stories.map((s) => (s.id === updated.id ? updated : s))
          : [...prev.stories, updated],
      };
    });
    showToast(`Saved story #${updated.number}`);
  };

  const handleDeleteStory = (storyId: string) => {
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.filter((s) => s.id !== storyId),
    }));
    showToast('Story removed from board');
  };

  const handleCreateStory = (defaultColumn: ColumnId = 'product-backlog') => {
    const nextNumber =
      project.stories.reduce((max, s) => Math.max(max, s.number), 0) + 1;
    const draftStory: UserStory = {
      id: `story-${Date.now()}`,
      number: nextNumber,
      title: '',
      column: defaultColumn,
      labels: ['enhancement'],
      estimate: 3,
      sprint: project.sprint.title,
      assignee: project.githubUsername,
      role: 'user',
      need: '',
      benefit: '',
      acceptanceCriteria: [{ given: '', when: '', then: '' }],
      completedDay:
        defaultColumn === 'done' ? project.sprint.currentDay : undefined,
    };
    setSelectedStory(draftStory);
  };

  const handleAssignAllToUser = () => {
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.map((s) => ({
        ...s,
        assignee: prev.githubUsername,
      })),
    }));
    showToast(`Assigned all stories to @${project.githubUsername}`);
  };

  const handleAssignAllToSprint = () => {
    setProject((prev) => ({
      ...prev,
      stories: prev.stories.map((s) => ({
        ...s,
        sprint: prev.sprint.title,
      })),
    }));
    showToast(`Linked all stories to "${project.sprint.title}"`);
  };

  const handleAddHistoricalSprint = () => {
    const existing = project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;
    const newSprint: HistoricalSprint = {
      id: `hist-${Date.now()}`,
      title: `Past Sprint ${existing.length + 1}`,
      committedPoints: 34,
      completedPoints: 30,
      durationDays: project.sprint.durationDays,
    };
    setProject((prev) => ({
      ...prev,
      historicalSprints: [
        ...(prev.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS),
        newSprint,
      ],
    }));
    showToast(`Logged "${newSprint.title}"`);
  };

  const handleUpdateHistoricalSprint = (
    sprintId: string,
    updates: Partial<Omit<HistoricalSprint, 'id'>>
  ) => {
    setProject((prev) => ({
      ...prev,
      historicalSprints: (
        prev.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS
      ).map((s) => (s.id === sprintId ? { ...s, ...updates } : s)),
    }));
  };

  const handleDeleteHistoricalSprint = (sprintId: string) => {
    setProject((prev) => ({
      ...prev,
      historicalSprints: (
        prev.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS
      ).filter((s) => s.id !== sprintId),
    }));
    showToast('Removed historical sprint');
  };

  const handleAddRetroItem = (
    category: RetroCategory,
    text: string,
    actionOwner?: string
  ) => {
    const newItem: RetroItem = {
      id: `retro-${Date.now()}`,
      category,
      text,
      author: project.githubUsername,
      actionOwner,
      votes: 1,
      createdAt: new Date().toISOString(),
    };
    setProject((prev) => ({
      ...prev,
      retrospectiveItems: [
        ...(prev.retrospectiveItems ?? DEFAULT_RETRO_ITEMS),
        newItem,
      ],
    }));
    const label =
      category === 'start' ? 'Start' : category === 'stop' ? 'Stop' : 'Continue';
    showToast(`Added feedback note to ${label}`);
  };

  const handleUpdateRetroItem = (
    itemId: string,
    updates: Partial<Omit<RetroItem, 'id' | 'createdAt'>>
  ) => {
    setProject((prev) => ({
      ...prev,
      retrospectiveItems: (
        prev.retrospectiveItems ?? DEFAULT_RETRO_ITEMS
      ).map((item) => (item.id === itemId ? { ...item, ...updates } : item)),
    }));
  };

  const handleDeleteRetroItem = (itemId: string) => {
    setProject((prev) => ({
      ...prev,
      retrospectiveItems: (
        prev.retrospectiveItems ?? DEFAULT_RETRO_ITEMS
      ).filter((item) => item.id !== itemId),
    }));
    showToast('Removed retrospective note');
  };

  const handleVoteRetroItem = (itemId: string) => {
    setProject((prev) => ({
      ...prev,
      retrospectiveItems: (
        prev.retrospectiveItems ?? DEFAULT_RETRO_ITEMS
      ).map((item) =>
        item.id === itemId ? { ...item, votes: item.votes + 1 } : item
      ),
    }));
  };

  const handleMoveRetroItem = (itemId: string, category: RetroCategory) => {
    setProject((prev) => ({
      ...prev,
      retrospectiveItems: (
        prev.retrospectiveItems ?? DEFAULT_RETRO_ITEMS
      ).map((item) => (item.id === itemId ? { ...item, category } : item)),
    }));
  };

  const handleAddConfluenceNote = (
    column: ConfluenceColumnId,
    text: string
  ) => {
    const newNote: ConfluenceStickyNote = {
      id: `conf-${Date.now()}`,
      column,
      text,
      author: project.githubUsername,
      createdAt: new Date().toISOString(),
    };
    setProject((prev) => ({
      ...prev,
      confluenceNotes: [
        ...(prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES),
        newNote,
      ],
    }));
    showToast('Added sticky note');
  };

  const handleUpdateConfluenceNote = (
    noteId: string,
    updates: Partial<Omit<ConfluenceStickyNote, 'id' | 'createdAt'>>
  ) => {
    setProject((prev) => ({
      ...prev,
      confluenceNotes: (
        prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES
      ).map((n) => (n.id === noteId ? { ...n, ...updates } : n)),
    }));
  };

  const handleDeleteConfluenceNote = (noteId: string) => {
    setProject((prev) => ({
      ...prev,
      confluenceNotes: (
        prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES
      ).filter((n) => n.id !== noteId),
    }));
    showToast('Deleted sticky note');
  };

  const handleMoveConfluenceNote = (
    noteId: string,
    column: ConfluenceColumnId
  ) => {
    setProject((prev) => ({
      ...prev,
      confluenceNotes: (
        prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES
      ).map((n) => (n.id === noteId ? { ...n, column } : n)),
    }));
  };

  const handleToggleConfluenceStamp = (
    noteId: string,
    stamp: ConfluenceStamp
  ) => {
    setProject((prev) => ({
      ...prev,
      confluenceNotes: (
        prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES
      ).map((n) => {
        if (n.id !== noteId) return n;
        const currentStamps = n.stamps ?? {};
        return {
          ...n,
          stamps: {
            ...currentStamps,
            [stamp]: (currentStamps[stamp] ?? 0) + 1,
          },
        };
      }),
    }));
  };

  const handleDuplicateConfluenceNote = (
    sourceNote: ConfluenceStickyNote,
    targetColumn?: ConfluenceColumnId
  ) => {
    const clone: ConfluenceStickyNote = {
      ...sourceNote,
      id: `conf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      column: targetColumn ?? sourceNote.column,
      locked: false,
      stamps: sourceNote.stamps ? { ...sourceNote.stamps } : undefined,
      createdAt: new Date().toISOString(),
    };
    setProject((prev) => ({
      ...prev,
      confluenceNotes: [
        ...(prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES),
        clone,
      ],
    }));
    showToast('Duplicated sticky note');
  };

  const handleClearConfluenceStamps = () => {
    setProject((prev) => ({
      ...prev,
      confluenceNotes: (
        prev.confluenceNotes ?? DEFAULT_CONFLUENCE_NOTES
      ).map((n) => ({ ...n, stamps: undefined })),
    }));
    showToast('Cleared all stamps');
  };

  const handleSyncConfluenceFromKanban = () => {
    const columnMap: Record<ColumnId, ConfluenceColumnId> = {
      'product-backlog': 'todo',
      'sprint-backlog': 'todo',
      'in-progress': 'in-progress',
      'review-qa': 'in-review',
      done: 'done',
    };
    setProject((prev) => {
      const synced: ConfluenceStickyNote[] = prev.stories.map((story) => ({
        id: `conf-sync-${story.id}`,
        column: story.flagged ? 'blocked' : columnMap[story.column],
        text: `#${story.number} ${story.title}`,
        author: story.assignee ?? prev.githubUsername,
        createdAt: new Date().toISOString(),
      }));
      return {
        ...prev,
        confluenceNotes: synced,
      };
    });
    showToast('Synced Confluence Dashboard with Kanban stories');
  };

  const handleCreateEpic = (epic: Omit<Epic, 'id'>) => {
    const newEpic: Epic = {
      ...epic,
      id: `epic-${Date.now()}`,
    };
    setProject((prev) => ({
      ...prev,
      epics: [...(prev.epics ?? DEFAULT_EPICS), newEpic],
    }));
    showToast(`Created epic "${newEpic.title}"`);
  };

  const handleDeleteEpic = (epicId: string) => {
    setProject((prev) => ({
      ...prev,
      epics: (prev.epics ?? DEFAULT_EPICS).filter((e) => e.id !== epicId),
      stories: prev.stories.map((s) =>
        s.epicId === epicId ? { ...s, epicId: undefined } : s
      ),
    }));
    showToast('Removed epic');
  };

  const handleConfirmCompleteSprint = (options: {
    logToVelocity: boolean;
    moveIncompleteToBacklog: boolean;
    nextSprintTitle: string;
  }) => {
    setProject((prev) => {
      const sprintStories = prev.stories.filter(
        (s) => s.sprint === prev.sprint.title
      );
      const completedPts = sprintStories
        .filter((s) => s.column === 'done')
        .reduce((sum, s) => sum + (s.estimate ?? 0), 0);
      const committedPts = sprintStories.reduce(
        (sum, s) => sum + (s.estimate ?? 0),
        0
      );

      const nextHistory = options.logToVelocity
        ? [
            ...(prev.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS),
            {
              id: `hist-${Date.now()}`,
              title: prev.sprint.title,
              committedPoints: committedPts,
              completedPoints: completedPts,
              durationDays: prev.sprint.durationDays,
            },
          ]
        : prev.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;

      const nextStories = prev.stories.map((s) => {
        if (s.sprint !== prev.sprint.title || s.column === 'done') return s;
        return options.moveIncompleteToBacklog
          ? { ...s, column: 'product-backlog' as ColumnId, sprint: null }
          : { ...s, sprint: options.nextSprintTitle };
      });

      return {
        ...prev,
        historicalSprints: nextHistory,
        sprint: {
          ...prev.sprint,
          title: options.nextSprintTitle,
          currentDay: 1,
        },
        stories: nextStories,
      };
    });
    showToast(`Completed sprint and started "${options.nextSprintTitle}"`);
  };

  const handleSaveSettings = (updates: {
    displayName: string;
    githubUsername: string;
    repoName: string;
    sprintTitle: string;
    startDate: string;
    endDate: string;
    durationDays: number;
    currentDay: number;
    syncStoriesToNewValues: boolean;
  }) => {
    setProject((prev) => {
      const nextStories = updates.syncStoriesToNewValues
        ? prev.stories.map((s) => ({
            ...s,
            assignee:
              s.assignee === prev.githubUsername
                ? updates.githubUsername
                : s.assignee,
            sprint:
              s.sprint === prev.sprint.title ? updates.sprintTitle : s.sprint,
          }))
        : prev.stories;

      const nextUrl = updates.syncStoriesToNewValues
        ? `https://github.com/${updates.githubUsername}/${updates.repoName}/blob/main/.github/ISSUE_TEMPLATE/user-story.md`
        : prev.submittedRepoUrl;

      return {
        ...prev,
        displayName: updates.displayName,
        githubUsername: updates.githubUsername,
        repoName: updates.repoName,
        submittedRepoUrl: nextUrl,
        sprint: {
          title: updates.sprintTitle,
          startDate: updates.startDate,
          endDate: updates.endDate,
          durationDays: updates.durationDays,
          currentDay: updates.currentDay,
        },
        stories: nextStories,
      };
    });
    showToast('Updated sprint and GitHub profile');
  };

  const handleResetDefault = () => {
    setProject(createDefaultProjectState());
    setActiveLens('none');
    showToast('Restored default compliant project');
  };

  const recordExport = (
    taskNumber: number,
    filename: string,
    format: ExportFormat
  ) => {
    setProject((prev) => ({
      ...prev,
      exportedProofs: {
        ...prev.exportedProofs,
        [taskNumber]: {
          filename,
          format,
          exportedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const handleExportTaskScreenshot = async (
    taskNumber: number,
    baseName: string,
    lens: TaskLens | undefined,
    format: ExportFormat
  ) => {
    setSelectedStory(null);
    try {
      const filename =
        taskNumber === 9
          ? await exportBurndownScreenshot(project, format)
          : await exportKanbanBoardScreenshot(
              project,
              baseName,
              lens ?? 'none',
              format
            );
      recordExport(taskNumber, filename, format);
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Export failed — try Full Board View for manual capture');
    }
  };

  const handleExportAllScreenshots = async (format: ExportFormat) => {
    const screenshotTasks = audit.tasks.filter(
      (t) => t.deliveryType === 'screenshot' && t.screenshotBaseName
    );

    for (const task of screenshotTasks) {
      await handleExportTaskScreenshot(
        task.taskNumber,
        task.screenshotBaseName!,
        task.lens,
        format
      );
      await new Promise((resolve) => setTimeout(resolve, 260));
    }
    showToast(`Exported all 8 assignment screenshots (.${format})`);
  };

  const handleInspectTask = (view: WorkspaceView, lens?: TaskLens) => {
    setActiveView(view);
    if (view === 'board') {
      setActiveLens(lens ?? 'none');
    }
    setScreenshotMode(false);
    setMobileMenuOpen(false);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (Hidden in Clean Screenshot Mode) */}
      {!screenshotMode && (
        <aside
          className={`hidden md:flex flex-col shrink-0 bg-white border-r border-slate-200 transition-all duration-150 ${
            sidebarCollapsed ? 'w-16' : 'w-64'
          }`}
        >
          {/* Brand + Collapse Toggle */}
          <div className="h-14 px-3 flex items-center justify-between border-b border-slate-200">
            {!sidebarCollapsed && (
              <span className="font-mono text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap truncate pl-2">
                {project.repoName}
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 ${
                sidebarCollapsed ? 'mx-auto' : ''
              }`}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Primary Grouped Navigation */}
          <nav
            className="flex-1 px-2 py-3 space-y-3 overflow-y-auto"
            aria-label="Workspace navigation"
          >
            {NAV_GROUPS.map((group) => {
              const items = NAV_ITEMS.filter((i) => i.group === group);
              const isCollapsed = Boolean(collapsedNavGroups[group]);
              return (
                <div key={group} className="space-y-1">
                  {!sidebarCollapsed && (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedNavGroups((prev) => ({
                          ...prev,
                          [group]: !prev[group],
                        }))
                      }
                      className="w-full px-2.5 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600"
                    >
                      <span>{group}</span>
                      {isCollapsed ? (
                        <ChevronRight className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  )}

                  {(sidebarCollapsed || !isCollapsed) &&
                    items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        item.id === 'board'
                          ? activeView === 'board' && activeLens !== 'task-2'
                          : activeView === item.id;
                      return (
                        <React.Fragment key={item.id}>
                          <button
                            type="button"
                            title={item.label}
                            onClick={() => {
                              setSelectedStory(null);
                              setActiveView(item.id);
                              if (item.id === 'board' && activeLens === 'task-2') {
                                setActiveLens('none');
                              }
                            }}
                            className={`w-full flex items-start gap-2.5 rounded-md text-left transition-colors ${
                              sidebarCollapsed
                                ? 'justify-center px-2 py-2.5'
                                : 'px-2.5 py-2'
                            } ${
                              isActive
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                sidebarCollapsed ? '' : 'mt-0.5'
                              } ${isActive ? 'text-white' : 'text-slate-400'}`}
                            />
                            {!sidebarCollapsed && (
                              <div className="min-w-0">
                                <div className="text-xs font-semibold leading-tight">
                                  {item.label}
                                </div>
                                <div
                                  className={`mt-0.5 text-[10.5px] truncate ${
                                    isActive ? 'text-slate-300' : 'text-slate-500'
                                  }`}
                                >
                                  {item.subtitle}
                                </div>
                              </div>
                            )}
                          </button>

                          {item.id === 'board' && !sidebarCollapsed && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStory(null);
                                setActiveView('board');
                                setActiveLens('task-2');
                              }}
                              className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors ${
                                activeView === 'board' && activeLens === 'task-2'
                                  ? 'bg-slate-900 text-white'
                                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                            >
                              <Tag
                                className={`w-4 h-4 mt-0.5 shrink-0 ${
                                  activeView === 'board' && activeLens === 'task-2'
                                    ? 'text-white'
                                    : 'text-slate-400'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold leading-tight">
                                  Product Backlog
                                </div>
                                <div
                                  className={`mt-0.5 text-[10.5px] truncate ${
                                    activeView === 'board' &&
                                    activeLens === 'task-2'
                                      ? 'text-slate-300'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  Task 2 · All 5 Columns Labeled
                                </div>
                              </div>
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                </div>
              );
            })}
          </nav>

          {/* Compact Live Rubric Summary */}
          {!sidebarCollapsed && (
            <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Rubric Readiness
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                  {audit.earnedPoints} / {audit.totalPoints} pts
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-700 transition-all duration-200"
                  style={{
                    width: `${Math.round((audit.earnedPoints / audit.totalPoints) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>{audit.passedTasks} of 9 tasks passing</span>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-700"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  Configure
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && !screenshotMode && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                Agile Submission Studio
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left text-xs font-semibold ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar Contract */}
        {!screenshotMode ? (
          <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="md:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900"
              >
                <Menu className="w-5 h-5" />
              </button>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-sm min-w-0"
              >
                <span className="font-mono text-xs text-slate-500 truncate">
                  {project.repoName}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-slate-900 whitespace-nowrap">
                  {activeView === 'board' && activeLens === 'task-2'
                    ? 'Product Backlog (All Labels)'
                    : VIEW_LABELS[activeView]}
                </span>
              </nav>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Profile photo & workspace settings (Admin)"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
            >
              <span className="w-7 h-7 rounded-full overflow-hidden border border-slate-300 bg-slate-900 text-white text-[10.5px] font-bold flex items-center justify-center shrink-0">
                {!headerAvatarError && project.avatarUrl ? (
                  <img
                    src={project.avatarUrl}
                    alt="Jamal Ahmed"
                    onError={() => setHeaderAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  'JA'
                )}
              </span>
              <span>Jamal Ahmed</span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                title="Quick jump (Ctrl/Cmd + K)"
                className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-800 transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Quick jump</span>
                <kbd className="font-mono text-[10px] px-1 py-0.5 rounded border border-slate-200 bg-white">
                  ⌘K
                </kbd>
              </button>
              <button
                type="button"
                onClick={handleDownloadExecutivePdf}
                title="Download one-click executive summary PDF (goals, burndown & risks)"
                aria-label="Download executive summary PDF"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Exec PDF</span>
              </button>
              <button
                type="button"
                onClick={handlePrintReport}
                title="Print executive project report"
                aria-label="Print executive project report"
                className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                {darkMode ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveView('audit')}
                className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Review &amp; Export ({audit.earnedPoints}/{audit.totalPoints})
              </button>
            </div>
          </header>
        ) : (
          <header className="h-11 shrink-0 bg-white border-b border-slate-200 px-6 flex items-center justify-center gap-2">
            <span className="w-6 h-6 rounded-full overflow-hidden border border-slate-300 bg-slate-900 text-white text-[9.5px] font-bold flex items-center justify-center shrink-0">
              {!headerAvatarError && project.avatarUrl ? (
                <img
                  src={project.avatarUrl}
                  alt="Jamal Ahmed"
                  onError={() => setHeaderAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                'JA'
              )}
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900 whitespace-nowrap">
              Jamal Ahmed
            </span>
          </header>
        )}

        {/* Active View Viewport */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeView === 'jira' && (
            <JiraSoftwareHub
              project={project}
              activeLens={activeLens}
              onChangeLens={(lens) => {
                setSelectedStory(null);
                setActiveLens(lens);
              }}
              onSelectStory={setSelectedStory}
              onCreateStory={handleCreateStory}
              onQuickCreateStory={(payload) => {
                setProject((prev) => {
                  const nextNum =
                    prev.stories.reduce(
                      (max, s) => Math.max(max, s.number),
                      0
                    ) + 1;
                  const newStory: UserStory = {
                    id: `story-${Date.now()}`,
                    number: nextNum,
                    title: payload.title,
                    column: 'product-backlog',
                    labels: [payload.label],
                    estimate: 3,
                    sprint: null,
                    assignee: prev.githubUsername,
                    role: 'team stakeholder',
                    need: payload.title,
                    benefit:
                      payload.description ||
                      'captured via Jira Software intake form',
                    acceptanceCriteria: [
                      {
                        given: 'the requested item is prioritized in backlog',
                        when: 'the engineering team implements the solution',
                        then: 'the stakeholder request is verified and resolved',
                      },
                    ],
                    issueType: payload.issueType,
                    priority: payload.priority,
                  };
                  return {
                    ...prev,
                    stories: [newStory, ...prev.stories],
                  };
                });
                showToast(`Created backlog issue "${payload.title}"`);
              }}
              onMoveStory={handleMoveStory}
              onExportScreenshot={handleExportTaskScreenshot}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenCompleteSprint={() => setCompleteSprintOpen(true)}
              onAssignAllToUser={handleAssignAllToUser}
              onAssignAllToSprint={handleAssignAllToSprint}
              onUpdateWipLimit={handleUpdateWipLimit}
              onCreateEpic={handleCreateEpic}
              onDeleteEpic={handleDeleteEpic}
              onAddIdea={(idea) => {
                const newIdea: RoadmapIdea = {
                  ...idea,
                  id: `idea-${Date.now()}`,
                };
                setProject((prev) => ({
                  ...prev,
                  roadmapIdeas: [
                    ...(prev.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS),
                    newIdea,
                  ],
                }));
                showToast(`Added idea "${newIdea.title}"`);
              }}
              onUpdateIdea={(ideaId, updates) =>
                setProject((prev) => ({
                  ...prev,
                  roadmapIdeas: (
                    prev.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS
                  ).map((i) => (i.id === ideaId ? { ...i, ...updates } : i)),
                }))
              }
              onDeleteIdea={(ideaId) => {
                setProject((prev) => ({
                  ...prev,
                  roadmapIdeas: (
                    prev.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS
                  ).filter((i) => i.id !== ideaId),
                }));
                showToast('Removed roadmap idea');
              }}
              onToggleDiscoveryPublished={() => {
                setProject((prev) => {
                  const next = !prev.productDiscoveryPublished;
                  showToast(
                    next
                      ? 'Published Product Discovery view'
                      : 'Unpublished Product Discovery view'
                  );
                  return { ...prev, productDiscoveryPublished: next };
                });
              }}
              onAddDiscoveryComment={(text) => {
                setProject((prev) => ({
                  ...prev,
                  productDiscoveryComments: [
                    ...(prev.productDiscoveryComments ??
                      DEFAULT_DISCOVERY_COMMENTS),
                    {
                      id: `dc-${Date.now()}`,
                      author: prev.displayName,
                      text,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }));
                showToast('Posted discovery comment');
              }}
              onDeleteDiscoveryComment={(commentId) => {
                setProject((prev) => ({
                  ...prev,
                  productDiscoveryComments: (
                    prev.productDiscoveryComments ??
                    DEFAULT_DISCOVERY_COMMENTS
                  ).filter((c) => c.id !== commentId),
                }));
                showToast('Removed discovery comment');
              }}
              onAddRelease={(release) => {
                const newRel: ReleaseVersion = {
                  ...release,
                  id: `rel-${Date.now()}`,
                };
                setProject((prev) => ({
                  ...prev,
                  releaseVersions: [
                    ...(prev.releaseVersions ?? DEFAULT_RELEASE_VERSIONS),
                    newRel,
                  ],
                  versions: Array.from(
                    new Set([...(prev.versions ?? DEFAULT_VERSIONS), newRel.name])
                  ),
                }));
                showToast(`Created release ${newRel.name}`);
              }}
              onUpdateRelease={(releaseId, updates) =>
                setProject((prev) => ({
                  ...prev,
                  releaseVersions: (
                    prev.releaseVersions ?? DEFAULT_RELEASE_VERSIONS
                  ).map((r) => (r.id === releaseId ? { ...r, ...updates } : r)),
                }))
              }
              onDeleteRelease={(releaseId) => {
                setProject((prev) => ({
                  ...prev,
                  releaseVersions: (
                    prev.releaseVersions ?? DEFAULT_RELEASE_VERSIONS
                  ).filter((r) => r.id !== releaseId),
                }));
                showToast('Removed release version');
              }}
              onUpdateStageNote={(stage, note) =>
                setProject((prev) => ({
                  ...prev,
                  sprintPlanningNotes: {
                    ...(prev.sprintPlanningNotes ?? {}),
                    [stage]: note,
                  },
                }))
              }
              onToggleSprintCheck={(checkKey) =>
                setProject((prev) => {
                  const curr = prev.sprintPlanningChecks ?? {};
                  return {
                    ...prev,
                    sprintPlanningChecks: {
                      ...curr,
                      [checkKey]: !curr[checkKey],
                    },
                  };
                })
              }
              onUpdateStoryCompletedDay={(storyId, day) =>
                setProject((prev) => ({
                  ...prev,
                  stories: prev.stories.map((s) =>
                    s.id === storyId ? { ...s, completedDay: day } : s
                  ),
                }))
              }
              onUpdateCurrentDay={(day) =>
                setProject((prev) => ({
                  ...prev,
                  sprint: { ...prev.sprint, currentDay: day },
                }))
              }
              onAddHistoricalSprint={handleAddHistoricalSprint}
              onUpdateHistoricalSprint={handleUpdateHistoricalSprint}
              onDeleteHistoricalSprint={handleDeleteHistoricalSprint}
              onAddConfluenceNote={handleAddConfluenceNote}
              onUpdateConfluenceNote={handleUpdateConfluenceNote}
              onDeleteConfluenceNote={handleDeleteConfluenceNote}
              onMoveConfluenceNote={handleMoveConfluenceNote}
              onToggleConfluenceStamp={handleToggleConfluenceStamp}
              onDuplicateConfluenceNote={handleDuplicateConfluenceNote}
              onClearConfluenceStamps={handleClearConfluenceStamps}
              onSyncConfluenceFromKanban={handleSyncConfluenceFromKanban}
              onAddComponent={(comp) => {
                setProject((prev) => ({
                  ...prev,
                  jiraComponents: [
                    ...(prev.jiraComponents ?? DEFAULT_JIRA_COMPONENTS),
                    { ...comp, id: `comp-${Date.now()}` },
                  ],
                }));
                showToast(`Created component "${comp.name}"`);
              }}
              onDeleteComponent={(compId) => {
                setProject((prev) => ({
                  ...prev,
                  jiraComponents: (
                    prev.jiraComponents ?? DEFAULT_JIRA_COMPONENTS
                  ).filter((c) => c.id !== compId),
                  stories: prev.stories.map((s) =>
                    s.componentId === compId ? { ...s, componentId: undefined } : s
                  ),
                }));
                showToast('Removed component');
              }}
              onAssignStoryComponent={(storyId, compId) =>
                setProject((prev) => ({
                  ...prev,
                  stories: prev.stories.map((s) =>
                    s.id === storyId ? { ...s, componentId: compId } : s
                  ),
                }))
              }
              onAddSecurityItem={(item) => {
                setProject((prev) => ({
                  ...prev,
                  securityItems: [
                    ...(prev.securityItems ?? DEFAULT_SECURITY_ITEMS),
                    { ...item, id: `sec-${Date.now()}` },
                  ],
                }));
                showToast('Added security check');
              }}
              onUpdateSecurityStatus={(id, status) =>
                setProject((prev) => ({
                  ...prev,
                  securityItems: (
                    prev.securityItems ?? DEFAULT_SECURITY_ITEMS
                  ).map((item) => (item.id === id ? { ...item, status } : item)),
                }))
              }
              onDeleteSecurityItem={(id) => {
                setProject((prev) => ({
                  ...prev,
                  securityItems: (
                    prev.securityItems ?? DEFAULT_SECURITY_ITEMS
                  ).filter((item) => item.id !== id),
                }));
                showToast('Removed security check');
              }}
              onAddDeployment={(dep) => {
                setProject((prev) => ({
                  ...prev,
                  deployments: [
                    {
                      ...dep,
                      id: `dep-${Date.now()}`,
                      deployedAt: new Date().toISOString(),
                    },
                    ...(prev.deployments ?? DEFAULT_DEPLOYMENTS),
                  ],
                }));
                showToast(`Logged deployment ${dep.version} → ${dep.environment}`);
              }}
              onUpdateDeploymentStatus={(id, status) =>
                setProject((prev) => ({
                  ...prev,
                  deployments: (prev.deployments ?? DEFAULT_DEPLOYMENTS).map(
                    (d) => (d.id === id ? { ...d, status } : d)
                  ),
                }))
              }
              onAddIncident={(inc) => {
                setProject((prev) => {
                  const list = prev.incidents ?? DEFAULT_INCIDENTS;
                  const nextNum = 105 + list.length;
                  return {
                    ...prev,
                    incidents: [
                      {
                        ...inc,
                        id: `inc-${Date.now()}`,
                        key: `INC-${nextNum}`,
                        createdAt: new Date().toISOString(),
                      },
                      ...list,
                    ],
                  };
                });
                showToast('Logged incident');
              }}
              onUpdateIncidentStatus={(id, status) =>
                setProject((prev) => ({
                  ...prev,
                  incidents: (prev.incidents ?? DEFAULT_INCIDENTS).map((i) =>
                    i.id === id ? { ...i, status } : i
                  ),
                }))
              }
              onDeleteIncident={(id) => {
                setProject((prev) => ({
                  ...prev,
                  incidents: (prev.incidents ?? DEFAULT_INCIDENTS).filter(
                    (i) => i.id !== id
                  ),
                }));
                showToast('Removed incident');
              }}
              onNotify={showToast}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => {
                setSelectedStory(null);
                setScreenshotMode((v) => !v);
              }}
              sectionRequest={jiraSectionRequest}
              onUpdateStoryInline={handleUpdateStoryInline}
              onBulkUpdateStories={handleBulkUpdateStories}
              onBulkDeleteStories={handleBulkDeleteStories}
              onExecuteAutomationRule={handleExecuteAutomationRule}
              onUpdateCustomLabels={handleUpdateCustomLabels}
            />
          )}

          {activeView === 'roadmap' && (
            <RoadmapView
              project={project}
              onSelectStory={setSelectedStory}
              onCreateEpic={handleCreateEpic}
              onAddIdea={(idea) => {
                const newIdea: RoadmapIdea = {
                  ...idea,
                  id: `idea-${Date.now()}`,
                };
                setProject((prev) => ({
                  ...prev,
                  roadmapIdeas: [
                    ...(prev.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS),
                    newIdea,
                  ],
                }));
                showToast(`Added idea "${newIdea.title}"`);
              }}
              onUpdateIdea={(ideaId, updates) =>
                setProject((prev) => ({
                  ...prev,
                  roadmapIdeas: (
                    prev.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS
                  ).map((i) => (i.id === ideaId ? { ...i, ...updates } : i)),
                }))
              }
              onDeleteIdea={(ideaId) => {
                setProject((prev) => ({
                  ...prev,
                  roadmapIdeas: (
                    prev.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS
                  ).filter((i) => i.id !== ideaId),
                }));
                showToast('Removed roadmap idea');
              }}
              onTogglePublished={() => {
                setProject((prev) => {
                  const next = !prev.productDiscoveryPublished;
                  showToast(
                    next
                      ? 'Published Product Discovery view'
                      : 'Unpublished Product Discovery view'
                  );
                  return { ...prev, productDiscoveryPublished: next };
                });
              }}
              onAddDiscoveryComment={(text) => {
                setProject((prev) => ({
                  ...prev,
                  productDiscoveryComments: [
                    ...(prev.productDiscoveryComments ??
                      DEFAULT_DISCOVERY_COMMENTS),
                    {
                      id: `dc-${Date.now()}`,
                      author: prev.displayName,
                      text,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }));
                showToast('Posted discovery comment');
              }}
              onDeleteDiscoveryComment={(commentId) => {
                setProject((prev) => ({
                  ...prev,
                  productDiscoveryComments: (
                    prev.productDiscoveryComments ??
                    DEFAULT_DISCOVERY_COMMENTS
                  ).filter((c) => c.id !== commentId),
                }));
                showToast('Removed discovery comment');
              }}
              onNotify={showToast}
            />
          )}

          {activeView === 'backlog' && (
            <BacklogView
              project={project}
              onSelectStory={setSelectedStory}
              onCreateStory={handleCreateStory}
              onCreateEpic={handleCreateEpic}
              onDeleteEpic={handleDeleteEpic}
              onOpenCompleteSprint={() => setCompleteSprintOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeView === 'sprint-planning' && (
            <SprintPlanningView
              project={project}
              onUpdateStageNote={(stage: SprintPlanStageId, note: string) =>
                setProject((prev) => ({
                  ...prev,
                  sprintPlanningNotes: {
                    ...(prev.sprintPlanningNotes ?? {}),
                    [stage]: note,
                  },
                }))
              }
              onToggleCheck={(checkKey: string) =>
                setProject((prev) => {
                  const curr = prev.sprintPlanningChecks ?? {};
                  return {
                    ...prev,
                    sprintPlanningChecks: {
                      ...curr,
                      [checkKey]: !curr[checkKey],
                    },
                  };
                })
              }
              onNavigateView={(view: WorkspaceView) => setActiveView(view)}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'board' && (
            <KanbanBoard
              project={project}
              activeLens={activeLens}
              onChangeLens={(lens) => {
                setSelectedStory(null);
                setActiveLens(lens);
              }}
              onSelectStory={setSelectedStory}
              onCreateStory={handleCreateStory}
              onMoveStory={handleMoveStory}
              onExportScreenshot={handleExportTaskScreenshot}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenCompleteSprint={() => setCompleteSprintOpen(true)}
              onAssignAllToUser={handleAssignAllToUser}
              onAssignAllToSprint={handleAssignAllToSprint}
              onUpdateWipLimit={handleUpdateWipLimit}
              onUpdateCustomLabels={handleUpdateCustomLabels}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => {
                setSelectedStory(null);
                setScreenshotMode((v) => !v);
              }}
            />
          )}

          {activeView === 'issues' && (
            <IssuesNavigatorView
              project={project}
              onSelectStory={setSelectedStory}
              onCreateStory={handleCreateStory}
              onMoveStory={handleMoveStory}
              onNotify={showToast}
            />
          )}

          {activeView === 'releases' && (
            <ReleasesView
              project={project}
              onAddRelease={(release: Omit<ReleaseVersion, 'id'>) => {
                const newRel: ReleaseVersion = {
                  ...release,
                  id: `rel-${Date.now()}`,
                };
                setProject((prev) => ({
                  ...prev,
                  releaseVersions: [
                    ...(prev.releaseVersions ?? DEFAULT_RELEASE_VERSIONS),
                    newRel,
                  ],
                  versions: Array.from(
                    new Set([...(prev.versions ?? DEFAULT_VERSIONS), newRel.name])
                  ),
                }));
                showToast(`Created release ${newRel.name}`);
              }}
              onUpdateRelease={(releaseId, updates) =>
                setProject((prev) => ({
                  ...prev,
                  releaseVersions: (
                    prev.releaseVersions ?? DEFAULT_RELEASE_VERSIONS
                  ).map((r) => (r.id === releaseId ? { ...r, ...updates } : r)),
                }))
              }
              onDeleteRelease={(releaseId) => {
                setProject((prev) => ({
                  ...prev,
                  releaseVersions: (
                    prev.releaseVersions ?? DEFAULT_RELEASE_VERSIONS
                  ).filter((r) => r.id !== releaseId),
                }));
                showToast('Removed release version');
              }}
              onSelectStory={setSelectedStory}
            />
          )}

          {activeView === 'reports' && (
            <ReportsView
              project={project}
              onNavigateView={(view: WorkspaceView) => setActiveView(view)}
            />
          )}

          {activeView === 'confluence' && (
            <ConfluenceDashboard
              project={project}
              onAddNote={handleAddConfluenceNote}
              onUpdateNote={handleUpdateConfluenceNote}
              onDeleteNote={handleDeleteConfluenceNote}
              onMoveNote={handleMoveConfluenceNote}
              onToggleStamp={handleToggleConfluenceStamp}
              onDuplicateNote={handleDuplicateConfluenceNote}
              onClearAllStamps={handleClearConfluenceStamps}
              onSyncFromKanban={handleSyncConfluenceFromKanban}
              onNotify={showToast}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'template' && (
            <TemplateStudio
              project={project}
              onUpdateTemplate={(userStoryTemplate) =>
                setProject((prev) => ({ ...prev, userStoryTemplate }))
              }
              onUpdateRepoUrl={(submittedRepoUrl) =>
                setProject((prev) => ({ ...prev, submittedRepoUrl }))
              }
            />
          )}

          {activeView === 'burndown' && (
            <BurndownView
              project={project}
              onUpdateStoryCompletedDay={(storyId, day) =>
                setProject((prev) => ({
                  ...prev,
                  stories: prev.stories.map((s) =>
                    s.id === storyId ? { ...s, completedDay: day } : s
                  ),
                }))
              }
              onUpdateCurrentDay={(day) =>
                setProject((prev) => ({
                  ...prev,
                  sprint: { ...prev.sprint, currentDay: day },
                }))
              }
              onAddHistoricalSprint={handleAddHistoricalSprint}
              onUpdateHistoricalSprint={handleUpdateHistoricalSprint}
              onDeleteHistoricalSprint={handleDeleteHistoricalSprint}
              onExportBurndown={(format) =>
                handleExportTaskScreenshot(
                  9,
                  '09-burndown-chart',
                  undefined,
                  format
                )
              }
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'analytics' && (
            <SprintAnalyticsView
              project={project}
              onNavigateView={setActiveView}
              onSelectStory={setSelectedStory}
              onAddHistoricalSprint={handleAddHistoricalSprint}
              onUpdateHistoricalSprint={handleUpdateHistoricalSprint}
              onDeleteHistoricalSprint={handleDeleteHistoricalSprint}
              onUpdateCurrentDay={(day) =>
                setProject((prev) => ({
                  ...prev,
                  sprint: { ...prev.sprint, currentDay: day },
                }))
              }
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'capacity' && (
            <SprintCapacityCalculator
              project={project}
              variant="standalone"
              onNavigateView={setActiveView}
            />
          )}

          {activeView === 'standup' && (
            <DailyStandupTimer
              project={project}
              onNavigateView={setActiveView}
              onSelectStory={setSelectedStory}
            />
          )}

          {activeView === 'retrospective' && (
            <RetrospectiveView
              project={project}
              onAddRetroItem={handleAddRetroItem}
              onUpdateRetroItem={handleUpdateRetroItem}
              onDeleteRetroItem={handleDeleteRetroItem}
              onVoteRetroItem={handleVoteRetroItem}
              onMoveRetroItem={handleMoveRetroItem}
              onNotify={showToast}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'team-phases' && (
            <TeamPhasesView
              project={project}
              onSelectPhase={(teamPhase: TeamPhaseId) => {
                setProject((prev) => ({ ...prev, teamPhase }));
                showToast(`Set current phase to ${teamPhase.toUpperCase()}`);
              }}
              onUpdatePhaseNote={(phase: TeamPhaseId, note: string) =>
                setProject((prev) => ({
                  ...prev,
                  teamPhaseNotes: {
                    ...(prev.teamPhaseNotes ?? {}),
                    [phase]: note,
                  },
                }))
              }
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'triads' && (
            <ProductTriadsView
              project={project}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'product-roles' && (
            <ProductRolesView
              project={project}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'dev-practices' && (
            <DevPracticesView
              project={project}
              onNavigateView={(view: WorkspaceView) => setActiveView(view)}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'safe' && (
            <SafePiPlanningView
              project={project}
              screenshotMode={screenshotMode}
              onToggleScreenshotMode={() => setScreenshotMode((v) => !v)}
            />
          )}

          {activeView === 'audit' && (
            <SubmissionAuditView
              project={project}
              tasks={audit.tasks}
              earnedPoints={audit.earnedPoints}
              totalPoints={audit.totalPoints}
              passedTasks={audit.passedTasks}
              onInspectTask={handleInspectTask}
              onExportTaskScreenshot={handleExportTaskScreenshot}
              onExportAllScreenshots={handleExportAllScreenshots}
            />
          )}

          {activeView === 'compliance' && (
            <PrivacyComplianceView project={project} onNotify={showToast} />
          )}

          {activeView === 'admin-docs' && (
            <AdminDocsVaultView project={project} onNotify={showToast} />
          )}
        </main>

        {/* Bottom Copyright Footer on Every Page */}
        <footer className="shrink-0 bg-white border-t border-slate-200 px-6 py-2.5 text-center text-xs text-slate-500">
          @ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
        </footer>
      </div>

      {/* Story Detail & Edit Drawer */}
      <StoryDrawer
        story={selectedStory}
        project={project}
        onClose={() => setSelectedStory(null)}
        onSave={handleSaveStory}
        onDelete={handleDeleteStory}
      />

      {/* Sprint & GitHub Profile Settings Modal */}
      <WorkspaceSettingsModal
        isOpen={settingsOpen}
        project={project}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onResetDefault={handleResetDefault}
        onUpdateAvatarUrl={(avatarUrl) => {
          setProject((prev) => ({ ...prev, avatarUrl }));
          showToast(
            avatarUrl
              ? 'Updated admin profile photo'
              : 'Removed admin profile photo'
          );
        }}
        onExportJson={handleExportJson}
        onImportJson={handleImportJsonTrigger}
        onExportCsv={handleExportCsv}
        onImportCsv={handleImportCsvTrigger}
        onPrintReport={handlePrintReport}
        onDownloadExecutivePdf={handleDownloadExecutivePdf}
      />

      {/* Hidden JSON & CSV Import Inputs */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJsonFile}
      />
      <input
        ref={csvImportInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleImportCsvFile}
      />

      {/* Cmd+K Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        project={project}
        navItems={NAV_ITEMS}
        darkMode={darkMode}
        onNavigateView={(view) => {
          setSelectedStory(null);
          setActiveView(view);
        }}
        onNavigateJiraSection={handleNavigateJiraSection}
        onSelectStory={setSelectedStory}
        onCreateStory={() => handleCreateStory('product-backlog')}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        onExportJson={handleExportJson}
        onImportJson={handleImportJsonTrigger}
        onExportCsv={handleExportCsv}
        onPrintReport={handlePrintReport}
        onDownloadExecutivePdf={handleDownloadExecutivePdf}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Complete Sprint Modal */}
      <CompleteSprintModal
        open={completeSprintOpen}
        project={project}
        onClose={() => setCompleteSprintOpen(false)}
        onConfirmComplete={handleConfirmCompleteSprint}
      />

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-md shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
