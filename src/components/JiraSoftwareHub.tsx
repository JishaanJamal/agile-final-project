import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Code2,
  Component,
  FileText,
  GanttChartSquare,
  Kanban,
  Layers,
  LayoutDashboard,
  ListChecks,
  Package,
  Plus,
  RefreshCcw,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Siren,
  TrendingDown,
  X,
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
  JiraComponent,
  ProjectState,
  ReleaseVersion,
  RoadmapIdea,
  SecurityCheckItem,
  SprintPlanStageId,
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
import { KanbanBoard } from './KanbanBoard';
import { ReleasesView } from './ReleasesView';
import { ReportsView } from './ReportsView';
import { RoadmapView } from './RoadmapView';
import { SprintPlanningView } from './SprintPlanningView';

export type JiraSectionId =
  | 'summary'
  | 'roadmap'
  | 'backlog'
  | 'sprint-planning'
  | 'board'
  | 'reports'
  | 'burndown'
  | 'issues'
  | 'components'
  | 'code'
  | 'security'
  | 'releases'
  | 'deployments'
  | 'incidents'
  | 'pages';

interface JiraSoftwareHubProps {
  project: ProjectState;
  activeLens: TaskLens;
  onChangeLens: (lens: TaskLens) => void;
  onSelectStory: (story: UserStory) => void;
  onCreateStory: (defaultColumn?: ColumnId) => void;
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
}

const SIDEBAR_GROUPS: {
  title: string;
  items: {
    id: JiraSectionId;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[];
}[] = [
  {
    title: 'Planning',
    items: [
      { id: 'summary', label: 'Summary', icon: LayoutDashboard },
      { id: 'roadmap', label: 'Roadmap & Discovery', icon: GanttChartSquare },
      { id: 'backlog', label: 'Backlog', icon: Layers },
      { id: 'sprint-planning', label: 'Sprint Planning', icon: RefreshCcw },
      { id: 'board', label: 'Board', icon: Kanban },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'burndown', label: 'Burndown & Velocity', icon: TrendingDown },
    ],
  },
  {
    title: 'Issues & Work',
    items: [
      { id: 'issues', label: 'Issues', icon: ListChecks },
      { id: 'components', label: 'Components', icon: Component },
    ],
  },
  {
    title: 'Development',
    items: [
      { id: 'code', label: 'Code', icon: Code2 },
      { id: 'security', label: 'Security', icon: ShieldCheck },
      { id: 'releases', label: 'Releases', icon: Package },
    ],
  },
  {
    title: 'Operations',
    items: [
      { id: 'deployments', label: 'Deployments', icon: Rocket },
      { id: 'incidents', label: 'Incidents & On-call', icon: Siren },
    ],
  },
  {
    title: 'Knowledge',
    items: [{ id: 'pages', label: 'Project pages', icon: FileText }],
  },
];

export const JiraSoftwareHub: React.FC<JiraSoftwareHubProps> = (props) => {
  const { project, screenshotMode } = props;
  const [section, setSection] = useState<JiraSectionId>('summary');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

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
    const allowed: JiraSectionId[] = [
      'summary',
      'roadmap',
      'backlog',
      'sprint-planning',
      'board',
      'reports',
      'burndown',
      'issues',
      'components',
      'code',
      'security',
      'releases',
      'deployments',
      'incidents',
      'pages',
    ];
    if (allowed.includes(target as JiraSectionId)) {
      setSection(target as JiraSectionId);
    }
  };

  const handleWorkspaceNavBridge = (view: WorkspaceView) => {
    if (view === 'burndown') setSection('burndown');
    else if (view === 'board') setSection('board');
    else if (view === 'backlog') setSection('backlog');
    else if (view === 'roadmap') setSection('roadmap');
    else if (view === 'reports') setSection('reports');
    else if (view === 'issues') setSection('issues');
    else if (view === 'releases') setSection('releases');
    else if (view === 'confluence') setSection('pages');
    else setSection('summary');
  };

  return (
    <div className="h-full w-full flex flex-col bg-white overflow-hidden">
      {/* Authentic Jira Software Top Navigation Bar */}
      {!screenshotMode && (
        <div className="h-10 shrink-0 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-3 z-20">
          <div className="flex items-center gap-4 min-w-0">
            {/* Jira Brand Mark */}
            <button
              type="button"
              onClick={() => setSection('summary')}
              className="flex items-center gap-2 text-sm font-bold text-[#172B4D] hover:opacity-80 shrink-0"
            >
              <span className="w-6 h-6 rounded bg-[#0052CC] flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 fill-white"
                  aria-hidden="true"
                >
                  <path d="M11.53 2c0 2.4 1.97 4.35 4.35 4.35h1.78v1.7c0 2.4 1.94 4.34 4.34 4.35V2.84a.84.84 0 0 0-.84-.84h-9.63ZM6.77 6.8a4.362 4.362 0 0 0 4.34 4.34h1.8v1.72a4.362 4.362 0 0 0 4.34 4.34V7.63a.841.841 0 0 0-.83-.83H6.77ZM2 11.6c0 2.4 1.95 4.34 4.35 4.35h1.78v1.72c.01 2.39 1.95 4.34 4.34 4.34v-9.57a.84.84 0 0 0-.84-.84H2Z" />
                </svg>
              </span>
              <span className="tracking-tight whitespace-nowrap">
                Jira Software
              </span>
            </button>

            {/* Quick top links */}
            <div className="hidden lg:flex items-center gap-1 text-xs font-medium text-slate-600">
              {(
                [
                  { id: 'summary', label: 'Your work' },
                  { id: 'roadmap', label: 'Plans' },
                  { id: 'backlog', label: 'Backlog' },
                  { id: 'board', label: 'Board' },
                  { id: 'reports', label: 'Dashboards' },
                  { id: 'issues', label: 'Filters' },
                ] as { id: JiraSectionId; label: string }[]
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`px-2.5 py-1.5 rounded hover:bg-slate-100 transition-colors ${
                    section === item.id
                      ? 'text-[#0052CC] font-semibold bg-blue-50/70'
                      : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => props.onCreateStory('product-backlog')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Create
            </button>
          </div>

          {/* Global Jira Search */}
          <div className="relative w-52 sm:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search issues, ideas..."
              className="w-full pl-8 pr-7 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:border-[#0052CC]"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            {searchFocused &&
              globalSearch.trim() !== '' &&
              (searchResults.stories.length > 0 ||
                searchResults.ideas.length > 0) && (
                <div className="absolute right-0 mt-1.5 w-80 rounded-lg border border-slate-200 bg-white shadow-xl py-2 z-40 text-xs">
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
                            setSection('roadmap');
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
        </div>
      )}

      {/* Jira Shell Body: Collapsible Left Project Sidebar + Active View */}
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
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {project.repoName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {project.repoName}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      Software project
                    </div>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label={sidebarOpen ? 'Collapse Jira sidebar' : 'Expand Jira sidebar'}
                className="p-1 rounded hover:bg-slate-200/70 text-slate-500 shrink-0"
              >
                {sidebarOpen ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Grouped Jira Nav */}
            <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.title} className="space-y-0.5">
                  {sidebarOpen && (
                    <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {group.title}
                    </div>
                  )}
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSection(item.id)}
                        title={item.label}
                        className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded text-left text-xs transition-colors ${
                          active
                            ? 'bg-blue-100/80 text-[#0052CC] font-semibold'
                            : 'text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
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

            {/* Project settings button */}
            <div className="p-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={props.onOpenSettings}
                title="Project settings"
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded text-xs text-slate-700 hover:bg-slate-200/60"
              >
                <Settings className="w-4 h-4 text-slate-500 shrink-0" />
                {sidebarOpen && <span className="truncate">Project settings</span>}
              </button>
            </div>
          </aside>
        )}

        {/* Active Jira Software Module */}
        <div
          className={`flex-1 min-w-0 min-h-0 bg-white ${
            section === 'board' || section === 'pages' || section === 'roadmap'
              ? 'overflow-hidden flex flex-col'
              : 'overflow-y-auto'
          }`}
        >
          {section === 'summary' && (
            <JiraSummaryView
              project={project}
              onNavigate={handleNavigateSub}
              onSelectStory={props.onSelectStory}
            />
          )}

          {section === 'roadmap' && (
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
              screenshotMode={props.screenshotMode}
              onToggleScreenshotMode={props.onToggleScreenshotMode}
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

          {section === 'issues' && (
            <IssuesNavigatorView
              project={project}
              onSelectStory={props.onSelectStory}
              onCreateStory={props.onCreateStory}
              onMoveStory={props.onMoveStory}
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
        </div>
      </div>
    </div>
  );
};
