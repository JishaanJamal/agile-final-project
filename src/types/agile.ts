export type ColumnId =
  | 'product-backlog'
  | 'sprint-backlog'
  | 'in-progress'
  | 'review-qa'
  | 'done';

export type BuiltinStoryLabel =
  | 'enhancement'
  | 'technical debt'
  | 'new feature'
  | 'documentation'
  | 'bug';

export type StoryLabel = BuiltinStoryLabel | (string & {});

export interface LabelDefinition {
  id: string;
  label: string;
  swatch: string;
  text: string;
  bg: string;
  border: string;
}

export interface GherkinCriterion {
  given: string;
  when: string;
  then: string;
}

export type IssueType = 'story' | 'task' | 'bug' | 'spike';

export type StoryPriority = 'highest' | 'high' | 'medium' | 'low';

export type EpicColor = 'emerald' | 'blue' | 'violet' | 'amber' | 'slate';

export interface Epic {
  id: string;
  key: string;
  title: string;
  description: string;
  color: EpicColor;
  startDate: string;
  endDate: string;
}

export interface UserStory {
  id: string;
  number: number;
  requirementNum?: number;
  title: string;
  column: ColumnId;
  labels: StoryLabel[];
  estimate: number | null;
  sprint: string | null;
  assignee: string | null;
  role: string;
  need: string;
  benefit: string;
  acceptanceCriteria: GherkinCriterion[];
  completedDay?: number;
  epicId?: string;
  issueType?: IssueType;
  priority?: StoryPriority;
  version?: string;
  linkedBranches?: number;
  flagged?: boolean;
  subtaskCount?: number;
  comments?: IssueComment[];
  timeLoggedHours?: number;
  componentId?: string;
}

export interface JiraComponent {
  id: string;
  name: string;
  description: string;
  lead: string;
}

export type DeployEnvironment = 'development' | 'staging' | 'production';

export type DeployStatus = 'succeeded' | 'in-progress' | 'rolled-back';

export interface DeploymentRecord {
  id: string;
  version: string;
  environment: DeployEnvironment;
  status: DeployStatus;
  deployedBy: string;
  deployedAt: string;
  commitRef: string;
}

export type IncidentSeverity = 'sev-1' | 'sev-2' | 'sev-3';

export type IncidentStatus = 'open' | 'investigating' | 'mitigated' | 'resolved';

export interface IncidentRecord {
  id: string;
  key: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignee: string;
  service: string;
  createdAt: string;
}

export interface SecurityCheckItem {
  id: string;
  title: string;
  category: string;
  severity: 'high' | 'medium' | 'low';
  status: 'open' | 'in-review' | 'resolved';
  owner: string;
}

export interface SprintConfig {
  title: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  currentDay: number;
}

export interface HistoricalSprint {
  id: string;
  title: string;
  committedPoints: number;
  completedPoints: number;
  durationDays: number;
}

export type ExportFormat = 'png' | 'jpeg';

export type TaskLens =
  | 'none'
  | 'task-1'
  | 'task-2'
  | 'task-4'
  | 'task-5'
  | 'task-6'
  | 'task-7'
  | 'task-8';

export type RetroCategory = 'start' | 'stop' | 'continue';

export interface RetroItem {
  id: string;
  category: RetroCategory;
  text: string;
  author: string;
  votes: number;
  createdAt: string;
  actionOwner?: string;
  resolved?: boolean;
}

export type ConfluenceColumnId =
  | 'todo'
  | 'in-progress'
  | 'in-review'
  | 'blocked'
  | 'done';

export type ConfluenceStamp = 'thumbs-up' | 'heart' | 'party';

export interface ConfluenceStickyNote {
  id: string;
  column: ConfluenceColumnId;
  text: string;
  author: string;
  locked?: boolean;
  stamps?: Partial<Record<ConfluenceStamp, number>>;
  createdAt: string;
}

export type TeamPhaseId = 'forming' | 'storming' | 'norming' | 'performing';

export type SprintPlanStageId = 'inputs' | 'what' | 'how' | 'who' | 'outputs';

export type RoadmapHorizon = 'now' | 'next' | 'later' | 'no-value';

export type RoadmapIdeaGoal =
  | 'increase-csat'
  | 'differentiate'
  | 'improve-conversion';

export interface IdeaInsight {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface RoadmapIdea {
  id: string;
  title: string;
  horizon: RoadmapHorizon;
  priorityScore: number;
  goal: RoadmapIdeaGoal;
  deliveryPct?: number;
  notes?: string;
  bet?: string;
  impact?: number; // 1-5
  effort?: number; // 1-5
  confidence?: number; // 1-5
  reach?: number; // 1-5
  insightsCount?: number;
  insightNotes?: IdeaInsight[];
  triaged?: boolean;
  archived?: boolean;
}

export interface CustomDiscoveryView {
  id: string;
  name: string;
  horizon: RoadmapHorizon | 'all';
  bet: string;
}

export interface DiscoveryFeedback {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface IssueComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export type ReleaseStatus = 'unreleased' | 'released' | 'archived';

export interface ReleaseVersion {
  id: string;
  name: string;
  description: string;
  status: ReleaseStatus;
  releaseDate: string;
}

export type WorkspaceView =
  | 'jira'
  | 'roadmap'
  | 'backlog'
  | 'sprint-planning'
  | 'board'
  | 'issues'
  | 'releases'
  | 'reports'
  | 'confluence'
  | 'standup'
  | 'template'
  | 'burndown'
  | 'analytics'
  | 'capacity'
  | 'retrospective'
  | 'team-phases'
  | 'triads'
  | 'product-roles'
  | 'dev-practices'
  | 'safe'
  | 'audit'
  | 'compliance'
  | 'admin-docs';

export interface ExportedProof {
  filename: string;
  format: ExportFormat;
  exportedAt: string;
}

export interface ProjectState {
  repoName: string;
  githubUsername: string;
  displayName: string;
  avatarUrl: string;
  sprint: SprintConfig;
  epics?: Epic[];
  versions?: string[];
  releaseVersions?: ReleaseVersion[];
  jiraComponents?: JiraComponent[];
  deployments?: DeploymentRecord[];
  incidents?: IncidentRecord[];
  securityItems?: SecurityCheckItem[];
  historicalSprints?: HistoricalSprint[];
  retrospectiveItems?: RetroItem[];
  confluenceNotes?: ConfluenceStickyNote[];
  teamPhase?: TeamPhaseId;
  teamPhaseNotes?: Partial<Record<TeamPhaseId, string>>;
  wipLimits?: Partial<Record<ColumnId, number | null>>;
  customLabels?: LabelDefinition[];
  sprintPlanningNotes?: Partial<Record<SprintPlanStageId, string>>;
  sprintPlanningChecks?: Record<string, boolean>;
  roadmapIdeas?: RoadmapIdea[];
  productDiscoveryPublished?: boolean;
  productDiscoveryComments?: IssueComment[];
  customDiscoveryViews?: CustomDiscoveryView[];
  discoveryFeedback?: DiscoveryFeedback[];
  stories: UserStory[];
  userStoryTemplate: string;
  submittedRepoUrl: string;
  exportedProofs: Record<number, ExportedProof>;
}

export interface ColumnMeta {
  id: ColumnId;
  title: string;
  description: string;
}

export interface RubricCheckItem {
  id: string;
  label: string;
  points: number;
  passed: boolean;
  detail: string;
}

export interface TaskAuditResult {
  taskNumber: number;
  title: string;
  pointsPossible: number;
  pointsEarned: number;
  passed: boolean;
  screenshotBaseName?: string;
  deliveryType: 'screenshot' | 'url';
  lens?: TaskLens;
  targetView: WorkspaceView;
  summary: string;
  subChecks: RubricCheckItem[];
}
