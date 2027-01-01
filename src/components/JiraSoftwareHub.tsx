import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Columns3,
  Component,
  FileInput,
  FileText,
  GanttChartSquare,
  Gauge,
  GitBranch,
  GitFork,
  HelpCircle,
  Inbox,
  Kanban,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Megaphone,
  Package,
  Plus,
  Puzzle,
  RefreshCcw,
  Rocket,
  ScatterChart,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Table2,
  Target,
  TrendingDown,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ColumnId,
  ConfluenceColumnId,
  ConfluenceStamp,
  ConfluenceStickyNote,
  DeployStatus,
  DeploymentRecord,
  Epic,
  ExportFormat,
  HistoricalSprint,
  IncidentRecord,
  IncidentStatus,
  IssueType,
  JiraComponent,
  LabelDefinition,
  ProjectState,
  ReleaseVersion,
  RoadmapIdea,
  SecurityCheckItem,
  SprintPlanStageId,
  StoryLabel,
  StoryPriority,
  TaskLens,
  UserStory,
  WorkspaceView,
} from '../types/agile';
import { BacklogView } from './BacklogView';
import { BurndownView } from './BurndownView';
import { ConfluenceDashboard } from './ConfluenceDashboard';
import { IssueTypeIcon, getIssueKey } from './IssueMetaIcons';
import { IssuesNavigatorView } from './IssuesNavigatorView';
import {
  JiraCodeView,
  JiraComponentsView,
  JiraDeploymentsView,
  JiraIncidentsView,
  JiraSecurityView,
  JiraSummaryView,
} from './JiraDevOpsViews';
import {
  AutomationRule,
  JiraAppsView,
  JiraAutomationView,
  JiraCalendarView,
  JiraFormsView,
  JiraListView,
  JiraPeopleView,
  JiraProjectSettingsView,
} from './JiraExtendedViews';
import { KanbanBoard } from './KanbanBoard';
import { ReleasesView } from './ReleasesView';
import {
  JiraAuditLogView,
  JiraGoalsView,
  JiraTimeTrackingView,
  JiraWorkflowEditorView,
} from './JiraProModules';
import { ReportsView } from './ReportsView';
import { DiscoveryMode, RoadmapView } from './RoadmapView';
import { SprintAnalyticsView } from './SprintAnalyticsView';
import { SprintPlanningView } from './SprintPlanningView';
import { safeJsonParse, sanitizePlainText } from '../utils/security';

export type JiraSectionId =
  | 'summary'
  | 'discovery'
  | 'backlog'
  | 'sprint-planning'
  | 'board'
  | 'list'
  | 'calendar'
  | 'reports'
  | 'burndown'
  | 'analytics'
  | 'issues'
  | 'forms'
  | 'components'
  | 'code'
  | 'security'
  | 'releases'
  | 'deployments'
  | 'incidents'
  | 'automation'
  | 'pages'
  | 'people'
  | 'apps'
  | 'goals'
  | 'workflows'
  | 'timetracking'
  | 'audit-log'
  | 'settings';

type TopMenuId =
  | 'none'
  | 'switcher'
  | 'projects'
  | 'filters'
  | 'dashboards'
  | 'apps'
  | 'notifications'
  | 'help'
  | 'profile';

interface JiraSoftwareHubProps {
  project: ProjectState;
  activeLens: TaskLens;
  onChangeLens: (lens: TaskLens) => void;
  onSelectStory: (story: UserStory) => void;
  onCreateStory: (defaultColumn?: ColumnId) => void;
  onQuickCreateStory?: (payload: {
    title: string;
    issueType: IssueType;
    priority: StoryPriority;
    label: StoryLabel;
    description: string;
  }) => void;
  onMoveStory: (storyId: string, targetColumn: ColumnId) => void;
  onExportScreenshot: (
    taskNumber: number,
    baseName: string,
    lens: TaskLens | undefined,
    format: ExportFormat
  ) => void;
  onOpenSettings: () => void;
  onOpenCompleteSprint: () => void;
  onAssignAllToUser: () => void;
  onAssignAllToSprint: () => void;
  onUpdateWipLimit: (columnId: ColumnId, limit: number | null) => void;
  onUpdateCustomLabels?: (labels: LabelDefinition[]) => void;
  onCreateEpic: (epic: Omit<Epic, 'id'>) => void;
  onDeleteEpic: (epicId: string) => void;
  onAddIdea: (idea: Omit<RoadmapIdea, 'id'>) => void;
  onUpdateIdea: (
    ideaId: string,
    updates: Partial<Omit<RoadmapIdea, 'id'>>
  ) => void;
  onDeleteIdea: (ideaId: string) => void;
  onToggleDiscoveryPublished: () => void;
  onAddDiscoveryComment: (text: string) => void;
  onDeleteDiscoveryComment: (commentId: string) => void;
  onAddRelease: (release: Omit<ReleaseVersion, 'id'>) => void;
  onUpdateRelease: (
    releaseId: string,
    updates: Partial<Omit<ReleaseVersion, 'id'>>
  ) => void;
  onDeleteRelease: (releaseId: string) => void;
  onUpdateStageNote: (stage: SprintPlanStageId, note: string) => void;
  onToggleSprintCheck: (checkKey: string) => void;
  onUpdateStoryCompletedDay: (storyId: string, day: number) => void;
  onUpdateCurrentDay: (day: number) => void;
  onAddHistoricalSprint: () => void;
  onUpdateHistoricalSprint: (
    sprintId: string,
    updates: Partial<Omit<HistoricalSprint, 'id'>>
  ) => void;
  onDeleteHistoricalSprint: (sprintId: string) => void;
  onAddConfluenceNote: (column: ConfluenceColumnId, text: string) => void;
  onUpdateConfluenceNote: (
    noteId: string,
    updates: Partial<Omit<ConfluenceStickyNote, 'id' | 'createdAt'>>
  ) => void;
  onDeleteConfluenceNote: (noteId: string) => void;
  onMoveConfluenceNote: (noteId: string, column: ConfluenceColumnId) => void;
  onToggleConfluenceStamp: (noteId: string, stamp: ConfluenceStamp) => void;
  onDuplicateConfluenceNote: (
    sourceNote: ConfluenceStickyNote,
    targetColumn?: ConfluenceColumnId
  ) => void;
  onClearConfluenceStamps: () => void;
  onSyncConfluenceFromKanban: () => void;
  onAddComponent: (comp: Omit<JiraComponent, 'id'>) => void;
  onDeleteComponent: (compId: string) => void;
  onAssignStoryComponent: (storyId: string, compId: string | undefined) => void;
  onAddSecurityItem: (item: Omit<SecurityCheckItem, 'id'>) => void;
  onUpdateSecurityStatus: (
    id: string,
    status: SecurityCheckItem['status']
  ) => void;
  onDeleteSecurityItem: (id: string) => void;
  onAddDeployment: (dep: Omit<DeploymentRecord, 'id' | 'deployedAt'>) => void;
  onUpdateDeploymentStatus: (id: string, status: DeployStatus) => void;
  onAddIncident: (inc: Omit<IncidentRecord, 'id' | 'key' | 'createdAt'>) => void;
  onUpdateIncidentStatus: (id: string, status: IncidentStatus) => void;
  onDeleteIncident: (id: string) => void;
  onNotify: (msg: string) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
  sectionRequest?: { section: JiraSectionId; nonce: number } | null;
  onUpdateStoryInline?: (storyId: string, updates: Partial<UserStory>) => void;
  onBulkUpdateStories?: (
    storyIds: string[],
    updates: Partial<UserStory>
  ) => void;
  onBulkDeleteStories?: (storyIds: string[]) => void;
  onExecuteAutomationRule?: (rule: AutomationRule) => number;
}

const DISCOVERY_NAV_ITEMS: {
  mode: DiscoveryMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { mode: 'all-ideas', label: 'All ideas', icon: Lightbulb },
  { mode: 'impact', label: 'Impact assessment', icon: Gauge },
  { mode: 'ideas', label: 'Roadmap', icon: Columns3 },
  { mode: 'matrix', label: 'Impact vs Effort', icon: ScatterChart },
  { mode: 'timeline', label: 'Timeline roadmap', icon: GanttChartSquare },
  { mode: 'intake', label: 'Idea intake', icon: Inbox },
  { mode: 'tree', label: 'Opportunity tree', icon: GitFork },
  { mode: 'archive', label: 'Archive', icon: Archive },
];

const SIDEBAR_GROUPS: {
  id: string;
  title: string;
  items: {
    id: JiraSectionId;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[];
}[] = [
  {
    id: 'planning',
    title: 'Planning',
    items: [
      { id: 'summary', label: 'Summary', icon: LayoutDashboard },
      { id: 'backlog', label: 'Backlog', icon: Layers },
      { id: 'sprint-planning', label: 'Sprint Planning', icon: RefreshCcw },
      { id: 'board', label: 'Board', icon: Kanban },
      { id: 'list', label: 'List', icon: Table2 },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'burndown', label: 'Burndown & Velocity', icon: TrendingDown },
      { id: 'analytics', label: 'Sprint Analytics', icon: Activity },
      { id: 'goals', label: 'Goals & OKRs', icon: Target },
    ],
  },
  {
    id: 'work',
    title: 'Issues & Work',
    items: [
      { id: 'issues', label: 'Issues', icon: ListChecks },
      { id: 'timetracking', label: 'Time Tracking', icon: Clock },
      { id: 'forms', label: 'Forms', icon: FileInput },
      { id: 'components', label: 'Components', icon: Component },
    ],
  },
  {
    id: 'devops',
    title: 'Development & Ops',
    items: [
      { id: 'code', label: 'Code', icon: Code2 },
      { id: 'security', label: 'Security', icon: ShieldCheck },
      { id: 'releases', label: 'Releases', icon: Package },
      { id: 'deployments', label: 'Deployments', icon: Rocket },
      { id: 'incidents', label: 'Incidents & On-call', icon: Siren },
      { id: 'workflows', label: 'Workflows', icon: GitBranch },
      { id: 'automation', label: 'Automation', icon: Zap },
    ],
  },
  {
    id: 'knowledge',
    title: 'Knowledge & Admin',
    items: [
      { id: 'pages', label: 'Project pages', icon: FileText },
      { id: 'people', label: 'People & Teams', icon: Users },
      { id: 'apps', label: 'Apps', icon: Puzzle },
      { id: 'audit-log', label: 'Security Audit Log', icon: ShieldAlert },
      { id: 'settings', label: 'Project settings', icon: Settings },
    ],
  },
];

export const JiraSoftwareHub: React.FC<JiraSoftwareHubProps> = (props) => {
  const { project, screenshotMode } = props;
  const [section, setSection] = useState<JiraSectionId>('discovery');
  const [discoveryMode, setDiscoveryMode] = useState<DiscoveryMode>('ideas');

  useEffect(() => {
    if (props.sectionRequest?.section) {
      setSection(props.sectionRequest.section);
      if (props.sectionRequest.section === 'discovery') {
        setDiscoveryMode('ideas');
      }
    }
  }, [props.sectionRequest?.section, props.sectionRequest?.nonce]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [openMenu, setOpenMenu] = useState<TopMenuId>('none');
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [project.avatarUrl]);

  // Sidebar feedback modal & quick Create view modal
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [createViewOpen, setCreateViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [newViewTarget, setNewViewTarget] = useState<DiscoveryMode>('ideas');
  const [savedViews, setSavedViews] = useState<
    { id: string; name: string; target: DiscoveryMode }[]
  >(() => {
    try {
      const raw = localStorage.getItem('jira-hub-custom-views-v1');
      const parsed = safeJsonParse<unknown>(raw, []);
      return Array.isArray(parsed)
        ? (parsed as { id: string; name: string; target: DiscoveryMode }[])
        : [];
    } catch {
      return [];
    }
  });
  const searchBlurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (searchBlurTimerRef.current !== null) {
        window.clearTimeout(searchBlurTimerRef.current);
      }
    };
  }, []);

  const openDiscoveryView = (mode: DiscoveryMode) => {
    setDiscoveryMode(mode);
    setSection('discovery');
    setOpenMenu('none');
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { stories: [] as UserStory[], ideas: [] as RoadmapIdea[] };
    return {
      stories: project.stories
        .filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            getIssueKey(project.repoName, s.number).toLowerCase().includes(q)
        )
        .slice(0, 5),
      ideas: (project.roadmapIdeas ?? [])
        .filter((i) => i.title.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [globalSearch, project.stories, project.roadmapIdeas, project.repoName]);

  const handleNavigateSub = (target: string) => {
    if (target === 'roadmap') {
      openDiscoveryView('ideas');
      return;
    }
    const allowed: JiraSectionId[] = [
      'summary',
      'discovery',
      'backlog',
      'sprint-planning',
      'board',
      'list',
      'calendar',
      'reports',
      'burndown',
      'analytics',
      'issues',
      'forms',
      'components',
      'code',
      'security',
      'releases',
      'deployments',
      'incidents',
      'automation',
      'pages',
      'people',
      'apps',
      'goals',
      'workflows',
      'timetracking',
      'audit-log',
      'settings',
    ];
    if (allowed.includes(target as JiraSectionId)) {
      setSection(target as JiraSectionId);
    }
    setOpenMenu('none');
  };

  const handleWorkspaceNavBridge = (view: WorkspaceView) => {
    if (view === 'burndown') setSection('burndown');
    else if (view === 'analytics') setSection('analytics');
    else if (view === 'board') setSection('board');
    else if (view === 'backlog') setSection('backlog');
    else if (view === 'roadmap') openDiscoveryView('ideas');
    else if (view === 'reports') setSection('reports');
    else if (view === 'issues') setSection('issues');
    else if (view === 'releases') setSection('releases');
    else if (view === 'confluence') setSection('pages');
    else setSection('summary');
  };

  const intakeCount = (project.roadmapIdeas ?? []).filter(
    (i) => i.triaged === false && !i.archived
  ).length;
  const archivedCount = (project.roadmapIdeas ?? []).filter(
    (i) => i.archived
  ).length;
  const openIncidentsCount = (project.incidents ?? []).filter(
    (i) => i.status !== 'resolved'
  ).length;

  const initials = project.displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const toggleMenu = (menu: TopMenuId) => {
    setOpenMenu((curr) => (curr === menu ? 'none' : menu));
  };

  const isFullHeightView =
    section === 'board' ||
    section === 'pages' ||
    section === 'discovery' ||
    section === 'list' ||
    section === 'calendar';

  return (
    <div
      className="h-full w-full flex flex-col bg-white overflow-hidden"
      onClick={() => {
        if (openMenu !== 'none') setOpenMenu('none');
      }}
    >
      {/* Complete Jira Software Top Navigation Bar (Matching Screenshot) */}
      {!screenshotMode && (
        <div
          className="h-10 shrink-0 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 z-30 relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left: App Switcher, Jira Mark, Menus, Create */}
          <div className="flex items-center gap-1 min-w-0">
            {/* 9-dot App Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('switcher')}
                aria-label="Switch Jira apps"
                className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${
                  openMenu === 'switcher' ? 'bg-blue-50 text-[#0052CC]' : ''
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              {openMenu === 'switcher' && (
                <div className="absolute left-0 mt-1.5 w-60 rounded-lg border border-slate-200 bg-white shadow-xl p-2 z-50 text-xs space-y-0.5">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Switch to
                  </div>
                  {[
                    {
                      label: 'Jira Software',
                      sub: 'Boards, Sprints & Backlog',
                      action: () => handleNavigateSub('board'),
                    },
                    {
                      label: 'Jira Product Discovery',
                      sub: 'Roadmap, Ideas & Scoring',
                      action: () => openDiscoveryView('ideas'),
                    },
                    {
                      label: 'Confluence Pages',
                      sub: 'Whiteboard & Team Docs',
                      action: () => handleNavigateSub('pages'),
                    },
                    {
                      label: 'Operations & Incidents',
                      sub: 'Deployments & On-call',
                      action: () => handleNavigateSub('incidents'),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.action}
                      className="w-full px-2.5 py-2 rounded text-left hover:bg-blue-50 transition-colors"
                    >
                      <div className="font-semibold text-slate-900">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.sub}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Jira Brand Mark */}
            <button
              type="button"
              onClick={() => handleNavigateSub('summary')}
              className="flex items-center gap-1.5 px-1.5 py-1 text-sm font-bold text-[#172B4D] hover:opacity-80 shrink-0"
            >
              <span className="w-5 h-5 rounded bg-[#0052CC] flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 fill-white"
                  aria-hidden="true"
                >
                  <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35h1.78v1.7c0 2.4 1.94 4.34 4.34 4.35V2.84a.84.84 0 0 0-.84-.84h-9.63ZM6.77 6.8a4.362 4.362 0 0 0 4.34 4.34h1.8v1.72a4.362 4.362 0 0 0 4.34 4.34V7.63a.841.841 0 0 0-.83-.83H6.77ZM2 11.6c0 2.4 1.95 4.34 4.35 4.35h1.78v1.72c.01 2.39 1.95 4.34 4.34 4.34v-9.57a.84.84 0 0 0-.84-.84H2Z" />
                </svg>
              </span>
              <span className="tracking-tight whitespace-nowrap">Jira</span>
            </button>

            {/* Primary Nav Items matching Screenshot */}
            <div className="hidden lg:flex items-center gap-0.5 text-xs font-medium text-slate-600 ml-1">
              <button
                type="button"
                onClick={() => handleNavigateSub('summary')}
                className={`px-2 py-1 rounded hover:bg-slate-100 whitespace-nowrap ${
                  section === 'summary' ? 'text-[#0052CC] font-semibold' : ''
                }`}
              >
                Your work
              </button>

              {/* Projects dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('projects')}
                  className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-slate-100 whitespace-nowrap ${
                    openMenu === 'projects' ? 'bg-blue-50 text-[#0052CC]' : ''
                  }`}
                >
                  Projects
                  <ChevronDown className="w-3 h-3" />
                </button>
                {openMenu === 'projects' && (
                  <div className="absolute left-0 mt-1.5 w-60 rounded-lg border border-slate-200 bg-white shadow-xl py-1.5 z-50 text-xs">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Current Project
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigateSub('board')}
                      className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-blue-50 text-left"
                    >
                      <span className="w-6 h-6 rounded bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {project.repoName.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">
                          {project.repoName}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          Software &amp; Discovery project
                        </div>
                      </div>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => openDiscoveryView('all-ideas')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50"
                    >
                      Open Product Discovery
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateSub('settings')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50"
                    >
                      Project settings
                    </button>
                  </div>
                )}
              </div>

              {/* Filters dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('filters')}
                  className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-slate-100 whitespace-nowrap ${
                    openMenu === 'filters' ? 'bg-blue-50 text-[#0052CC]' : ''
                  }`}
                >
                  Filters
                  <ChevronDown className="w-3 h-3" />
                </button>
                {openMenu === 'filters' && (
                  <div className="absolute left-0 mt-1.5 w-52 rounded-lg border border-slate-200 bg-white shadow-xl py-1.5 z-50 text-xs">
                    {[
                      { label: 'View all issues', target: 'issues' },
                      { label: 'List spreadsheet view', target: 'list' },
                      { label: 'Sprint Backlog', target: 'backlog' },
                      { label: 'Intake Forms', target: 'forms' },
                    ].map((f) => (
                      <button
                        key={f.label}
                        type="button"
                        onClick={() => handleNavigateSub(f.target)}
                        className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-blue-50 hover:text-[#0052CC]"
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dashboards dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('dashboards')}
                  className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-slate-100 whitespace-nowrap ${
                    openMenu === 'dashboards' ? 'bg-blue-50 text-[#0052CC]' : ''
                  }`}
                >
                  Dashboards
                  <ChevronDown className="w-3 h-3" />
                </button>
                {openMenu === 'dashboards' && (
                  <div className="absolute left-0 mt-1.5 w-52 rounded-lg border border-slate-200 bg-white shadow-xl py-1.5 z-50 text-xs">
                    {[
                      { label: 'Project Summary', target: 'summary' },
                      { label: 'Agile Reports', target: 'reports' },
                      { label: 'Burndown & Velocity', target: 'burndown' },
                      { label: 'Sprint Analytics', target: 'analytics' },
                      { label: 'Security Dashboard', target: 'security' },
                    ].map((d) => (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => handleNavigateSub(d.target)}
                        className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-blue-50 hover:text-[#0052CC]"
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleNavigateSub('people')}
                className={`px-2 py-1 rounded hover:bg-slate-100 whitespace-nowrap ${
                  section === 'people' ? 'text-[#0052CC] font-semibold' : ''
                }`}
              >
                People
              </button>

              {/* Apps dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('apps')}
                  className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-slate-100 whitespace-nowrap ${
                    openMenu === 'apps' ? 'bg-blue-50 text-[#0052CC]' : ''
                  }`}
                >
                  Apps
                  <ChevronDown className="w-3 h-3" />
                </button>
                {openMenu === 'apps' && (
                  <div className="absolute left-0 mt-1.5 w-52 rounded-lg border border-slate-200 bg-white shadow-xl py-1.5 z-50 text-xs">
                    <button
                      type="button"
                      onClick={() => handleNavigateSub('apps')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-blue-50"
                    >
                      Explore marketplace apps
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateSub('automation')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-blue-50"
                    >
                      Automation rules
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateSub('code')}
                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-blue-50"
                    >
                      GitHub for Jira
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => props.onCreateStory('product-backlog')}
              className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Create
            </button>
          </div>

          {/* Right: Search + Notifications + Help + Settings + Avatar */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative w-36 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => {
                  if (searchBlurTimerRef.current !== null) {
                    window.clearTimeout(searchBlurTimerRef.current);
                    searchBlurTimerRef.current = null;
                  }
                  setSearchFocused(true);
                }}
                onBlur={() => {
                  if (searchBlurTimerRef.current !== null) {
                    window.clearTimeout(searchBlurTimerRef.current);
                  }
                  searchBlurTimerRef.current = window.setTimeout(() => {
                    setSearchFocused(false);
                    searchBlurTimerRef.current = null;
                  }, 180);
                }}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search"
                className="w-full pl-7 pr-6 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:border-[#0052CC]"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              {searchFocused &&
                globalSearch.trim() !== '' &&
                (searchResults.stories.length > 0 ||
                  searchResults.ideas.length > 0) && (
                  <div className="absolute right-0 mt-1.5 w-80 rounded-lg border border-slate-200 bg-white shadow-xl py-2 z-50 text-xs">
                    {searchResults.stories.length > 0 && (
                      <div>
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Issues
                        </div>
                        {searchResults.stories.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onMouseDown={() => {
                              props.onSelectStory(s);
                              setGlobalSearch('');
                            }}
                            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-blue-50 text-left"
                          >
                            <IssueTypeIcon type={s.issueType} />
                            <span className="font-mono text-slate-500 shrink-0">
                              {getIssueKey(project.repoName, s.number)}
                            </span>
                            <span className="truncate text-slate-900">
                              {s.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.ideas.length > 0 && (
                      <div className="mt-1 pt-1 border-t border-slate-100">
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Product Discovery Ideas
                        </div>
                        {searchResults.ideas.map((i) => (
                          <button
                            key={i.id}
                            type="button"
                            onMouseDown={() => {
                              openDiscoveryView('ideas');
                              setGlobalSearch('');
                            }}
                            className="w-full px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-blue-50 text-left"
                          >
                            <span className="truncate text-slate-900">
                              {i.title}
                            </span>
                            <span className="text-[10px] uppercase text-slate-500 shrink-0">
                              {i.horizon}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('notifications')}
                aria-label="Notifications"
                className="relative p-1.5 rounded hover:bg-slate-100 text-slate-600"
              >
                <Bell className="w-4 h-4" />
                {openIncidentsCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
                )}
              </button>
              {openMenu === 'notifications' && (
                <div className="absolute right-0 mt-1.5 w-72 rounded-lg border border-slate-200 bg-white shadow-xl p-3 z-50 text-xs space-y-2">
                  <div className="font-semibold text-slate-900 pb-1 border-b border-slate-100">
                    Notifications
                  </div>
                  <div className="text-slate-600">
                    • <strong>{project.sprint.title}</strong> is active with{' '}
                    {project.stories.filter((s) => s.column !== 'done').length}{' '}
                    open issues.
                  </div>
                  {intakeCount > 0 && (
                    <div className="text-slate-600">
                      • <strong>{intakeCount}</strong> idea(s) waiting in{' '}
                      <button
                        type="button"
                        onClick={() => openDiscoveryView('intake')}
                        className="text-[#0052CC] hover:underline font-medium"
                      >
                        Idea intake
                      </button>
                      .
                    </div>
                  )}
                  {openIncidentsCount > 0 && (
                    <div className="text-rose-700">
                      • <strong>{openIncidentsCount}</strong> open incident(s) in{' '}
                      <button
                        type="button"
                        onClick={() => handleNavigateSub('incidents')}
                        className="underline font-medium"
                      >
                        Incidents &amp; On-call
                      </button>
                      .
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Help */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('help')}
                aria-label="Jira Help"
                className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              {openMenu === 'help' && (
                <div className="absolute right-0 mt-1.5 w-64 rounded-lg border border-slate-200 bg-white shadow-xl p-3 z-50 text-xs space-y-1.5">
                  <div className="font-semibold text-slate-900 pb-1 border-b border-slate-100">
                    Jira Quick Guide
                  </div>
                  <div className="text-slate-600">
                    • Switch between <strong>Software</strong> &amp;{' '}
                    <strong>Discovery VIEWS</strong> from the left sidebar.
                  </div>
                  <div className="text-slate-600">
                    • Drag cards across columns in <strong>Board</strong> and{' '}
                    <strong>Roadmap</strong>.
                  </div>
                  <div className="text-slate-600">
                    • Use <strong>Forms</strong> to collect stakeholder ideas or
                    tickets directly into your backlog.
                  </div>
                </div>
              )}
            </div>

            {/* Settings gear */}
            <button
              type="button"
              onClick={() => handleNavigateSub('settings')}
              aria-label="Project settings"
              className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${
                section === 'settings' ? 'bg-blue-50 text-[#0052CC]' : ''
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* User Avatar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('profile')}
                aria-label="Account profile"
                className="w-7 h-7 rounded-full overflow-hidden bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center hover:ring-2 hover:ring-blue-500/40"
              >
                {!avatarError && project.avatarUrl ? (
                  <img
                    src={project.avatarUrl}
                    alt={project.displayName}
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </button>
              {openMenu === 'profile' && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-lg border border-slate-200 bg-white shadow-xl p-3 z-50 text-xs space-y-1.5">
                  <div className="font-semibold text-slate-900">
                    {project.displayName}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    @{project.githubUsername}
                  </div>
                  <div className="pt-1.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu('none');
                        props.onOpenSettings();
                      }}
                      className="w-full text-left py-1 text-[#0052CC] hover:underline font-medium"
                    >
                      Edit profile &amp; sprint
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Jira Shell Body: Complete Left Sidebar + Active View */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {!screenshotMode && (
          <aside
            className={`shrink-0 bg-[#F7F8F9] border-r border-slate-200 flex flex-col transition-all duration-150 ${
              sidebarOpen ? 'w-56' : 'w-12'
            }`}
          >
            {/* Project header */}
            <div className="px-2.5 py-2 border-b border-slate-200/80 flex items-center justify-between gap-2">
              {sidebarOpen ? (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {project.repoName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {project.repoName}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      {section === 'discovery'
                        ? 'Discovery project'
                        : 'Software project'}
                    </div>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label={
                  sidebarOpen ? 'Collapse Jira sidebar' : 'Expand Jira sidebar'
                }
                className="p-1 rounded hover:bg-slate-200/70 text-slate-500 shrink-0"
              >
                {sidebarOpen ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Grouped Nav: Discovery VIEWS (matching screenshot) + Complete Software Suite */}
            <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-3">
              {/* DISCOVERY VIEWS GROUP (Matches image_d5b9bd4c.png exactly) */}
              <div className="space-y-0.5">
                {sidebarOpen && (
                  <div className="px-2 pb-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => toggleGroup('views')}
                      className="text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                    >
                      Views
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreateViewOpen(true)}
                      title="Create a view"
                      aria-label="Create a view"
                      className="p-0.5 rounded hover:bg-slate-200 text-slate-500"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {!collapsedGroups.views && (
                  <>
                    {DISCOVERY_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active =
                        section === 'discovery' && discoveryMode === item.mode;
                      return (
                        <button
                          key={item.mode}
                          type="button"
                          onClick={() => openDiscoveryView(item.mode)}
                          title={item.label}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-xs transition-colors ${
                            active
                              ? 'bg-blue-100/80 text-[#0052CC] font-semibold'
                              : 'text-slate-700 hover:bg-slate-200/60'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                active ? 'text-[#0052CC]' : 'text-slate-500'
                              }`}
                            />
                            {sidebarOpen && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>
                          {sidebarOpen && item.mode === 'intake' && intakeCount > 0 && (
                            <span className="px-1 rounded bg-amber-100 text-amber-800 font-mono text-[10px]">
                              {intakeCount}
                            </span>
                          )}
                          {sidebarOpen && item.mode === 'archive' && archivedCount > 0 && (
                            <span className="px-1 rounded bg-slate-200 text-slate-700 font-mono text-[10px]">
                              {archivedCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {sidebarOpen &&
                      savedViews.map((sv) => (
                        <button
                          key={sv.id}
                          type="button"
                          onClick={() => openDiscoveryView(sv.target)}
                          className="w-full flex items-center gap-2 px-2 py-1 rounded text-xs text-indigo-700 hover:bg-indigo-50 truncate"
                        >
                          <Columns3 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{sv.name}</span>
                        </button>
                      ))}
                    {sidebarOpen && (
                      <button
                        type="button"
                        onClick={() => setCreateViewOpen(true)}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-slate-600 hover:bg-slate-200/60"
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">Create a view</span>
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* SOFTWARE, WORK, DEVOPS & ADMIN GROUPS */}
              {SIDEBAR_GROUPS.map((group) => (
                <div
                  key={group.id}
                  className="space-y-0.5 pt-2 border-t border-slate-200/70"
                >
                  {sidebarOpen && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      className="w-full px-2 pb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-800"
                    >
                      <span>{group.title}</span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${
                          collapsedGroups[group.id] ? '-rotate-90' : ''
                        }`}
                      />
                    </button>
                  )}
                  {!collapsedGroups[group.id] &&
                    group.items.map((item) => {
                      const Icon = item.icon;
                      const active = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSection(item.id)}
                          title={item.label}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left text-xs transition-colors ${
                            active
                              ? 'bg-blue-100/80 text-[#0052CC] font-semibold'
                              : 'text-slate-700 hover:bg-slate-200/60'
                          }`}
                        >
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              active ? 'text-[#0052CC]' : 'text-slate-500'
                            }`}
                          />
                          {sidebarOpen && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </button>
                      );
                    })}
                </div>
              ))}
            </nav>

            {/* Bottom: Give feedback (Matching Screenshot) */}
            <div className="p-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                title="Give feedback"
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-slate-700 hover:bg-slate-200/60"
              >
                <Megaphone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                {sidebarOpen && <span className="truncate">Give feedback</span>}
              </button>
            </div>
          </aside>
        )}

        {/* Active Jira Software Module */}
        <div
          className={`flex-1 min-w-0 min-h-0 bg-white ${
            isFullHeightView ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'
          }`}
        >
          {section === 'summary' && (
            <JiraSummaryView
              project={project}
              onNavigate={handleNavigateSub}
              onSelectStory={props.onSelectStory}
            />
          )}

          {section === 'discovery' && (
            <RoadmapView
              project={project}
              onSelectStory={props.onSelectStory}
              onCreateEpic={props.onCreateEpic}
              onAddIdea={props.onAddIdea}
              onUpdateIdea={props.onUpdateIdea}
              onDeleteIdea={props.onDeleteIdea}
              onTogglePublished={props.onToggleDiscoveryPublished}
              onAddDiscoveryComment={props.onAddDiscoveryComment}
              onDeleteDiscoveryComment={props.onDeleteDiscoveryComment}
              onNotify={props.onNotify}
              controlledMode={discoveryMode}
              onModeChange={setDiscoveryMode}
              hideInternalTabs
            />
          )}

          {section === 'backlog' && (
            <BacklogView
              project={project}
              onSelectStory={props.onSelectStory}
              onCreateStory={props.onCreateStory}
              onCreateEpic={props.onCreateEpic}
              onDeleteEpic={props.onDeleteEpic}
              onOpenCompleteSprint={props.onOpenCompleteSprint}
              onOpenSettings={props.onOpenSettings}
            />
          )}

          {section === 'sprint-planning' && (
            <SprintPlanningView
              project={project}
              onUpdateStageNote={props.onUpdateStageNote}
              onToggleCheck={props.onToggleSprintCheck}
              onNavigateView={handleWorkspaceNavBridge}
              screenshotMode={props.screenshotMode}
              onToggleScreenshotMode={props.onToggleScreenshotMode}
            />
          )}

          {section === 'board' && (
            <KanbanBoard
              project={project}
              activeLens={props.activeLens}
              onChangeLens={props.onChangeLens}
              onSelectStory={props.onSelectStory}
              onCreateStory={props.onCreateStory}
              onMoveStory={props.onMoveStory}
              onExportScreenshot={props.onExportScreenshot}
              onOpenSettings={props.onOpenSettings}
              onOpenCompleteSprint={props.onOpenCompleteSprint}
              onAssignAllToUser={props.onAssignAllToUser}
              onAssignAllToSprint={props.onAssignAllToSprint}
              onUpdateWipLimit={props.onUpdateWipLimit}
              onUpdateCustomLabels={props.onUpdateCustomLabels}
              screenshotMode={props.screenshotMode}
              onToggleScreenshotMode={props.onToggleScreenshotMode}
            />
          )}

          {section === 'list' && (
            <JiraListView
              project={project}
              onSelectStory={props.onSelectStory}
              onMoveStory={props.onMoveStory}
              onCreateStory={props.onCreateStory}
              onUpdateStoryInline={props.onUpdateStoryInline}
              onBulkUpdateStories={props.onBulkUpdateStories}
              onBulkDeleteStories={props.onBulkDeleteStories}
            />
          )}

          {section === 'calendar' && (
            <JiraCalendarView
              project={project}
              onSelectStory={props.onSelectStory}
            />
          )}

          {section === 'reports' && (
            <ReportsView
              project={project}
              onNavigateView={handleWorkspaceNavBridge}
            />
          )}

          {section === 'burndown' && (
            <BurndownView
              project={project}
              onUpdateStoryCompletedDay={props.onUpdateStoryCompletedDay}
              onUpdateCurrentDay={props.onUpdateCurrentDay}
              onAddHistoricalSprint={props.onAddHistoricalSprint}
              onUpdateHistoricalSprint={props.onUpdateHistoricalSprint}
              onDeleteHistoricalSprint={props.onDeleteHistoricalSprint}
              onExportBurndown={(format) =>
                props.onExportScreenshot(
                  9,
                  '09-burndown-chart',
                  undefined,
                  format
                )
              }
              screenshotMode={props.screenshotMode}
              onToggleScreenshotMode={props.onToggleScreenshotMode}
            />
          )}

          {section === 'analytics' && (
            <SprintAnalyticsView
              project={project}
              onNavigateView={handleWorkspaceNavBridge}
              onSelectStory={props.onSelectStory}
              onAddHistoricalSprint={props.onAddHistoricalSprint}
              onUpdateHistoricalSprint={props.onUpdateHistoricalSprint}
              onDeleteHistoricalSprint={props.onDeleteHistoricalSprint}
              onUpdateCurrentDay={props.onUpdateCurrentDay}
              screenshotMode={props.screenshotMode}
              onToggleScreenshotMode={props.onToggleScreenshotMode}
            />
          )}

          {section === 'issues' && (
            <IssuesNavigatorView
              project={project}
              onSelectStory={props.onSelectStory}
              onCreateStory={props.onCreateStory}
              onMoveStory={props.onMoveStory}
              onNotify={props.onNotify}
            />
          )}

          {section === 'forms' && (
            <JiraFormsView
              project={project}
              onAddIdea={props.onAddIdea}
              onQuickCreateStory={(payload) => {
                if (props.onQuickCreateStory) {
                  props.onQuickCreateStory(payload);
                } else {
                  props.onCreateStory('product-backlog');
                }
              }}
              onNotify={props.onNotify}
            />
          )}

          {section === 'components' && (
            <JiraComponentsView
              project={project}
              onAddComponent={props.onAddComponent}
              onDeleteComponent={props.onDeleteComponent}
              onAssignStoryComponent={props.onAssignStoryComponent}
              onSelectStory={props.onSelectStory}
            />
          )}

          {section === 'code' && (
            <JiraCodeView
              project={project}
              onSelectStory={props.onSelectStory}
            />
          )}

          {section === 'security' && (
            <JiraSecurityView
              project={project}
              onAddSecurityItem={props.onAddSecurityItem}
              onUpdateSecurityStatus={props.onUpdateSecurityStatus}
              onDeleteSecurityItem={props.onDeleteSecurityItem}
            />
          )}

          {section === 'releases' && (
            <ReleasesView
              project={project}
              onAddRelease={props.onAddRelease}
              onUpdateRelease={props.onUpdateRelease}
              onDeleteRelease={props.onDeleteRelease}
              onSelectStory={props.onSelectStory}
            />
          )}

          {section === 'deployments' && (
            <JiraDeploymentsView
              project={project}
              onAddDeployment={props.onAddDeployment}
              onUpdateDeploymentStatus={props.onUpdateDeploymentStatus}
            />
          )}

          {section === 'incidents' && (
            <JiraIncidentsView
              project={project}
              onAddIncident={props.onAddIncident}
              onUpdateIncidentStatus={props.onUpdateIncidentStatus}
              onDeleteIncident={props.onDeleteIncident}
            />
          )}

          {section === 'automation' && (
            <JiraAutomationView
              project={project}
              onExecuteRule={props.onExecuteAutomationRule}
              onNotify={props.onNotify}
            />
          )}

          {section === 'pages' && (
            <ConfluenceDashboard
              project={project}
              onAddNote={props.onAddConfluenceNote}
              onUpdateNote={props.onUpdateConfluenceNote}
              onDeleteNote={props.onDeleteConfluenceNote}
              onMoveNote={props.onMoveConfluenceNote}
              onToggleStamp={props.onToggleConfluenceStamp}
              onDuplicateNote={props.onDuplicateConfluenceNote}
              onClearAllStamps={props.onClearConfluenceStamps}
              onSyncFromKanban={props.onSyncConfluenceFromKanban}
              onNotify={props.onNotify}
              screenshotMode={props.screenshotMode}
              onToggleScreenshotMode={props.onToggleScreenshotMode}
            />
          )}

          {section === 'people' && (
            <JiraPeopleView project={project} onNotify={props.onNotify} />
          )}

          {section === 'apps' && <JiraAppsView onNotify={props.onNotify} />}

          {section === 'goals' && (
            <JiraGoalsView project={project} onNotify={props.onNotify} />
          )}

          {section === 'workflows' && (
            <JiraWorkflowEditorView project={project} onNotify={props.onNotify} />
          )}

          {section === 'timetracking' && (
            <JiraTimeTrackingView
              project={project}
              onSelectStory={props.onSelectStory}
              onNotify={props.onNotify}
            />
          )}

          {section === 'audit-log' && (
            <JiraAuditLogView project={project} onNotify={props.onNotify} />
          )}

          {section === 'settings' && (
            <JiraProjectSettingsView
              project={project}
              onOpenSprintModal={props.onOpenSettings}
            />
          )}
        </div>
      </div>

      {/* Create a view modal */}
      {createViewOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setCreateViewOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white border border-slate-200 shadow-2xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Create a view
              </h2>
              <button
                type="button"
                onClick={() => setCreateViewOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              placeholder="e.g. Q4 Priority Bets"
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0052CC]"
            />
            <select
              value={newViewTarget}
              onChange={(e) => setNewViewTarget(e.target.value as DiscoveryMode)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              {DISCOVERY_NAV_ITEMS.map((item) => (
                <option key={item.mode} value={item.mode}>
                  Layout: {item.label}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreateViewOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = newViewName.trim();
                  if (!trimmed) return;
                  const next = [
                    ...savedViews,
                    { id: `sv-${Date.now()}`, name: trimmed, target: newViewTarget },
                  ];
                  setSavedViews(next);
                  try {
                    localStorage.setItem(
                      'jira-hub-custom-views-v1',
                      JSON.stringify(next)
                    );
                  } catch {
                    // ignore
                  }
                  setNewViewName('');
                  setCreateViewOpen(false);
                  openDiscoveryView(newViewTarget);
                  props.onNotify(`Created view "${trimmed}"`);
                }}
                className="px-3 py-1.5 rounded-md bg-[#0052CC] text-white text-xs font-semibold"
              >
                Save view
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Give feedback modal */}
      {feedbackOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setFeedbackOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-2xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Give feedback
              </h2>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Share ideas or issues about Jira Software..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0052CC]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!feedbackText.trim()) return;
                  try {
                    const raw = localStorage.getItem('jira-discovery-feedback-v1');
                    const parsed = safeJsonParse<unknown>(raw, []);
                    const prev = Array.isArray(parsed) ? parsed : [];
                    localStorage.setItem(
                      'jira-discovery-feedback-v1',
                      JSON.stringify([
                        {
                          id: `fb-${Date.now()}`,
                          text: sanitizePlainText(feedbackText.trim(), 1000),
                          createdAt: new Date().toISOString(),
                        },
                        ...prev,
                      ])
                    );
                  } catch {
                    // ignore
                  }
                  setFeedbackText('');
                  setFeedbackOpen(false);
                  props.onNotify('Thank you — feedback saved');
                }}
                className="px-3 py-1.5 rounded-md bg-[#0052CC] text-white text-xs font-semibold"
              >
                Send feedback
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
