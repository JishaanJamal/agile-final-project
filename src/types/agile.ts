export type ColumnId =
  | 'product-backlog'
  | 'sprint-backlog'
  | 'in-progress'
  | 'review-qa'
  | 'done';

export type StoryLabel =
  | 'enhancement'
  | 'technical debt'
  | 'new feature'
  | 'documentation'
  | 'bug';

export interface GherkinCriterion {
  given: string;
  when: string;
  then: string;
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
}

export interface SprintConfig {
  title: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  currentDay: number;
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

export type WorkspaceView = 'board' | 'template' | 'burndown' | 'audit';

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
