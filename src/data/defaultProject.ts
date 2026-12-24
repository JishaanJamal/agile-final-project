import {
  ColumnId,
  ColumnMeta,
  ConfluenceStickyNote,
  DeploymentRecord,
  Epic,
  HistoricalSprint,
  IncidentRecord,
  IssueComment,
  JiraComponent,
  LabelDefinition,
  ProjectState,
  ReleaseVersion,
  RetroItem,
  RoadmapIdea,
  SecurityCheckItem,
} from '../types/agile';

export const AVATAR_ASSET_PATH =
  '/src/assets/images/assignee_avatar_portrait_1797093327410.jpg';

export const KANBAN_COLUMNS: ColumnMeta[] = [
  {
    id: 'product-backlog',
    title: 'Product Backlog',
    description: 'Prioritized requirements and technical debt awaiting sprint commitment',
  },
  {
    id: 'sprint-backlog',
    title: 'Sprint Backlog',
    description: 'Stories committed to the current sprint and ready for engineering',
  },
  {
    id: 'in-progress',
    title: 'In Progress',
    description: 'Active stories currently under implementation',
  },
  {
    id: 'review-qa',
    title: 'Review/QA',
    description: 'Implemented stories undergoing code review and acceptance testing',
  },
  {
    id: 'done',
    title: 'Done',
    description: 'Verified stories meeting all Gherkin acceptance criteria',
  },
];

export const FIBONACCI_ESTIMATES = [1, 2, 3, 5, 8, 13] as const;

export const AVAILABLE_LABELS: LabelDefinition[] = [
  {
    id: 'enhancement',
    label: 'enhancement',
    swatch: '#1D4ED8',
    text: '#1E3A8A',
    bg: '#EFF6FF',
    border: '#BFDBFE',
  },
  {
    id: 'technical debt',
    label: 'technical debt',
    swatch: '#B45309',
    text: '#78350F',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  {
    id: 'new feature',
    label: 'new feature',
    swatch: '#0F766E',
    text: '#134E4A',
    bg: '#F0FDFA',
    border: '#99F6E4',
  },
  {
    id: 'documentation',
    label: 'documentation',
    swatch: '#475569',
    text: '#334155',
    bg: '#F8FAFC',
    border: '#CBD5E1',
  },
  {
    id: 'bug',
    label: 'bug',
    swatch: '#B91C1C',
    text: '#7F1D1D',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
];

export const BUILTIN_LABEL_IDS = AVAILABLE_LABELS.map((l) => l.id);

export const LABEL_COLOR_PRESETS = [
  '#1D4ED8', // Blue
  '#0F766E', // Teal
  '#047857', // Emerald
  '#B45309', // Amber
  '#EA580C', // Orange
  '#B91C1C', // Rose/Red
  '#BE185D', // Pink
  '#7C3AED', // Violet
  '#0891B2', // Cyan
  '#475569', // Slate
] as const;

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function mixRgb(
  base: { r: number; g: number; b: number },
  target: { r: number; g: number; b: number },
  weight: number
) {
  return rgbToHex(
    base.r * (1 - weight) + target.r * weight,
    base.g * (1 - weight) + target.g * weight,
    base.b * (1 - weight) + target.b * weight
  );
}

/**
 * Generates accessible swatch, text, background tint, and border hex colors
 * from any user-selected hex color.
 */
export function deriveLabelColors(swatchHex: string): {
  swatch: string;
  text: string;
  bg: string;
  border: string;
} {
  const rgb = hexToRgb(swatchHex);
  if (!rgb) {
    return {
      swatch: '#475569',
      text: '#334155',
      bg: '#F8FAFC',
      border: '#CBD5E1',
    };
  }
  const normalized = rgbToHex(rgb.r, rgb.g, rgb.b);
  return {
    swatch: normalized,
    text: mixRgb(rgb, { r: 15, g: 23, b: 42 }, 0.35),
    bg: mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.9),
    border: mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.65),
  };
}

export function getProjectLabels(
  project?: Pick<ProjectState, 'customLabels'>
): LabelDefinition[] {
  if (
    project?.customLabels &&
    Array.isArray(project.customLabels) &&
    project.customLabels.length > 0
  ) {
    return project.customLabels;
  }
  return AVAILABLE_LABELS;
}

export function getLabelStyle(
  labelId: string,
  project?: Pick<ProjectState, 'customLabels'>
): LabelDefinition {
  const list = getProjectLabels(project);
  const found = list.find((l) => l.id === labelId);
  if (found) return found;
  return {
    id: labelId,
    label: labelId,
    swatch: '#64748B',
    text: '#334155',
    bg: '#F8FAFC',
    border: '#CBD5E1',
  };
}

export const DEFAULT_USER_STORY_TEMPLATE = `---
name: User Story
about: Create a user story with Gherkin acceptance criteria
title: ""
labels: enhancement
assignees: ""
---

## User Story

**As a** [role]
**I need** [function]
**So that** [benefit]

### Details and Assumptions
* [Document what you know about this requirement]
* [List any technical, security, or business assumptions]

### Acceptance Criteria

\`\`\`gherkin
Given [some context]
When [certain action is taken]
Then [the outcome of action is observed]
\`\`\`
`;

const DEFAULT_SPRINT_TITLE = 'Sprint 1: Core Counter Service';
const DEFAULT_USERNAME = 'jamal-ahmed';
const DEFAULT_REPO = 'agile-final-project';

export const DEFAULT_HISTORICAL_SPRINTS: HistoricalSprint[] = [
  {
    id: 'hist-1',
    title: 'Sprint -2: Architecture & Setup',
    committedPoints: 30,
    completedPoints: 28,
    durationDays: 10,
  },
  {
    id: 'hist-2',
    title: 'Sprint -1: Core API Foundation',
    committedPoints: 36,
    completedPoints: 32,
    durationDays: 10,
  },
  {
    id: 'hist-3',
    title: 'Sprint 0: Auth & Health Checks',
    committedPoints: 38,
    completedPoints: 35,
    durationDays: 10,
  },
];

export const DEFAULT_RETRO_ITEMS: RetroItem[] = [
  {
    id: 'retro-1',
    category: 'start',
    text: 'Run automated linting and API contract tests in CI on every pull request before QA review.',
    author: DEFAULT_USERNAME,
    actionOwner: DEFAULT_USERNAME,
    votes: 6,
    createdAt: '2026-12-10T09:00:00Z',
  },
  {
    id: 'retro-2',
    category: 'start',
    text: 'Estimate stories with technical debt risks during backlog refinement instead of mid-sprint.',
    author: 'priya-nair',
    actionOwner: DEFAULT_USERNAME,
    votes: 4,
    createdAt: '2026-12-10T09:15:00Z',
  },
  {
    id: 'retro-3',
    category: 'stop',
    text: 'Moving stories to Review/QA without verifying every Gherkin Given/When/Then scenario.',
    author: DEFAULT_USERNAME,
    actionOwner: 'review-team',
    votes: 5,
    createdAt: '2026-12-10T09:20:00Z',
  },
  {
    id: 'retro-4',
    category: 'stop',
    text: 'Leaving more than two stories actively In Progress at once when waiting on peer reviews.',
    author: 'david-chen',
    votes: 3,
    createdAt: '2026-12-10T09:30:00Z',
  },
  {
    id: 'retro-5',
    category: 'continue',
    text: 'Keeping the standardized user-story.md GitHub template clear and strictly scoped with Gherkin syntax.',
    author: DEFAULT_USERNAME,
    votes: 7,
    createdAt: '2026-12-10T09:35:00Z',
  },
  {
    id: 'retro-6',
    category: 'continue',
    text: 'Tracking daily burndown velocity against historical sprint averages for early forecasting.',
    author: 'priya-nair',
    votes: 4,
    createdAt: '2026-12-10T09:42:00Z',
  },
];

export const DEFAULT_EPICS: Epic[] = [
  {
    id: 'epic-api',
    key: 'API',
    title: 'Core Counter API',
    description: 'CRUD HTTP endpoints to create, read, list, update, reset, and remove counters.',
    color: 'blue',
    startDate: '2026-11-24',
    endDate: '2026-12-10',
  },
  {
    id: 'epic-storage',
    key: 'DATA',
    title: 'Persistence Layer',
    description: 'Durable counter storage surviving service restarts and deployments.',
    color: 'violet',
    startDate: '2026-12-03',
    endDate: '2026-12-18',
  },
  {
    id: 'epic-cloud',
    key: 'CLOUD',
    title: 'Cloud & DevOps',
    description: 'Containerization, CI automation, and cloud HTTPS deployment pipeline.',
    color: 'emerald',
    startDate: '2026-11-28',
    endDate: '2026-12-16',
  },
  {
    id: 'epic-qa',
    key: 'QA',
    title: 'Quality & Compliance',
    description: 'Gherkin BDD test verification, health monitoring, and release readiness.',
    color: 'amber',
    startDate: '2026-12-01',
    endDate: '2026-12-22',
  },
];

export const DEFAULT_VERSIONS: string[] = ['v1.0', 'v1.1', 'v2.0'];

export const DEFAULT_CONFLUENCE_NOTES: ConfluenceStickyNote[] = [
  // To do (5 sticky notes)
  {
    id: 'conf-1',
    column: 'todo',
    text: 'Draft API contract docs for /counters endpoints',
    author: DEFAULT_USERNAME,
    stamps: { 'thumbs-up': 2 },
    createdAt: '2026-12-10T08:00:00Z',
  },
  {
    id: 'conf-2',
    column: 'todo',
    text: 'Review Docker multi-stage build size targets',
    author: DEFAULT_USERNAME,
    createdAt: '2026-12-10T08:10:00Z',
  },
  {
    id: 'conf-3',
    column: 'todo',
    text: 'Add CI coverage threshold badge to README',
    author: 'priya-nair',
    createdAt: '2026-12-10T08:20:00Z',
  },
  {
    id: 'conf-4',
    column: 'todo',
    text: 'Prepare Sprint 2 backlog refinement agenda',
    author: DEFAULT_USERNAME,
    createdAt: '2026-12-10T08:30:00Z',
  },
  {
    id: 'conf-5',
    column: 'todo',
    text: 'Audit Gherkin edge cases for reset endpoint',
    author: 'david-chen',
    createdAt: '2026-12-10T08:40:00Z',
  },
  // In progress (2 sticky notes)
  {
    id: 'conf-6',
    column: 'in-progress',
    text: 'Implement GET /counters list pagination response',
    author: DEFAULT_USERNAME,
    stamps: { heart: 1, 'thumbs-up': 2 },
    createdAt: '2026-12-10T09:00:00Z',
  },
  {
    id: 'conf-7',
    column: 'in-progress',
    text: 'Wire POST /counters/reset zero-state handler',
    author: DEFAULT_USERNAME,
    createdAt: '2026-12-10T09:15:00Z',
  },
  // In review (2 sticky notes)
  {
    id: 'conf-8',
    column: 'in-review',
    text: 'Verify GET /counters/:name 404 error payload',
    author: 'priya-nair',
    stamps: { 'thumbs-up': 1 },
    createdAt: '2026-12-10T09:30:00Z',
  },
  {
    id: 'conf-9',
    column: 'in-review',
    text: 'Peer review persistence adapter interface PR',
    author: 'david-chen',
    createdAt: '2026-12-10T09:45:00Z',
  },
  // Blocked (2 sticky notes)
  {
    id: 'conf-10',
    column: 'blocked',
    text: 'Waiting on staging DB secret key rotation',
    author: DEFAULT_USERNAME,
    locked: true,
    createdAt: '2026-12-10T10:00:00Z',
  },
  {
    id: 'conf-11',
    column: 'blocked',
    text: 'Clarify rate-limit headers with platform team',
    author: 'priya-nair',
    createdAt: '2026-12-10T10:15:00Z',
  },
  // Done (3 sticky notes)
  {
    id: 'conf-12',
    column: 'done',
    text: 'Create base counter service & health endpoint',
    author: DEFAULT_USERNAME,
    stamps: { party: 3, 'thumbs-up': 2 },
    createdAt: '2026-12-08T11:00:00Z',
  },
  {
    id: 'conf-13',
    column: 'done',
    text: 'Deploy counter API v1.0 over HTTPS',
    author: DEFAULT_USERNAME,
    stamps: { heart: 2, party: 1 },
    createdAt: '2026-12-09T14:00:00Z',
  },
  {
    id: 'conf-14',
    column: 'done',
    text: 'Standardize user-story.md Gherkin template',
    author: DEFAULT_USERNAME,
    stamps: { 'thumbs-up': 4 },
    createdAt: '2026-12-09T16:30:00Z',
  },
];

export const DEFAULT_WIP_LIMITS: Partial<Record<ColumnId, number | null>> = {
  'product-backlog': null,
  'sprint-backlog': 5,
  'in-progress': 3,
  'review-qa': 2,
  done: null,
};

export const DEFAULT_DISCOVERY_BETS = [
  'Increase adoption',
  'Drive 100k users',
  'Expand sales by 15%',
  'Compliance and security',
  'Improve CSAT by 20%',
  'Competitor parity',
] as const;

export const DEFAULT_DISCOVERY_COMMENTS: IssueComment[] = [
  {
    id: 'dc-1',
    author: 'Jamal Ahmed',
    text: 'Prioritized Smart Search and Cross-Product Sync for this quarter based on customer interview themes.',
    createdAt: '2026-12-08T10:15:00Z',
  },
  {
    id: 'dc-2',
    author: 'priya-nair',
    text: 'Linked 15 support insights to Seamless Collaboration in Confluence — effort estimate confirmed at 2.',
    createdAt: '2026-12-09T14:40:00Z',
  },
  {
    id: 'dc-3',
    author: 'david-chen',
    text: 'Moved Sustainability and Localization to review pending updated quarterly capacity.',
    createdAt: '2026-12-10T09:05:00Z',
  },
];

export const DEFAULT_ROADMAP_IDEAS: RoadmapIdea[] = [
  {
    id: 'idea-1',
    title: 'Smart Search Across Workspace',
    horizon: 'now',
    priorityScore: 100,
    goal: 'increase-csat',
    deliveryPct: 25,
    bet: 'Increase adoption',
    impact: 5,
    effort: 3,
    insightsCount: 20,
    triaged: true,
    insightNotes: [
      {
        id: 'ins-1',
        text: 'Enterprise teams cite slow cross-board search as the #1 onboarding blocker.',
        author: 'Jamal Ahmed',
        createdAt: '2026-12-04T11:00:00Z',
      },
    ],
  },
  {
    id: 'idea-2',
    title: 'Seamless Collaboration in Confluence',
    horizon: 'now',
    priorityScore: 90,
    goal: 'increase-csat',
    deliveryPct: 13,
    bet: 'Drive 100k users',
    impact: 3,
    effort: 2,
    insightsCount: 15,
    triaged: true,
  },
  {
    id: 'idea-3',
    title: 'Unified Notifications Center',
    horizon: 'now',
    priorityScore: 78,
    goal: 'increase-csat',
    deliveryPct: 10,
    bet: 'Expand sales by 15%',
    impact: 5,
    effort: 4,
    insightsCount: 10,
    triaged: true,
  },
  {
    id: 'idea-4',
    title: 'Cross-Product Task Sync',
    horizon: 'next',
    priorityScore: 60,
    goal: 'differentiate',
    bet: 'Compliance and security',
    impact: 5,
    effort: 3,
    insightsCount: 6,
    triaged: true,
  },
  {
    id: 'idea-5',
    title: 'Effortless Jira Setup Wizard',
    horizon: 'next',
    priorityScore: 55,
    goal: 'increase-csat',
    bet: 'Increase adoption',
    impact: 3,
    effort: 3,
    insightsCount: 6,
    triaged: true,
  },
  {
    id: 'idea-6',
    title: 'Seamless Jira-PR Linking',
    horizon: 'next',
    priorityScore: 45,
    goal: 'increase-csat',
    bet: 'Improve CSAT by 20%',
    impact: 2,
    effort: 2,
    insightsCount: 6,
    triaged: true,
  },
  {
    id: 'idea-7',
    title: 'Integrated Goal Tracking',
    horizon: 'later',
    priorityScore: 34,
    goal: 'improve-conversion',
    bet: 'Improve CSAT by 20%',
    impact: 3,
    effort: 2,
    insightsCount: 0,
    triaged: true,
  },
  {
    id: 'idea-8',
    title: 'Unified Board & Backlog Linking',
    horizon: 'later',
    priorityScore: 27,
    goal: 'differentiate',
    bet: 'Increase adoption',
    impact: 4,
    effort: 3,
    insightsCount: 0,
    triaged: true,
  },
  {
    id: 'idea-9',
    title: 'Smart Drafting in Confluence',
    horizon: 'later',
    priorityScore: 19,
    goal: 'improve-conversion',
    bet: 'Competitor parity',
    impact: 4,
    effort: 3,
    insightsCount: 8,
    triaged: true,
  },
  {
    id: 'idea-10',
    title: 'Real-Time Team Updates',
    horizon: 'later',
    priorityScore: 14,
    goal: 'improve-conversion',
    bet: 'Improve CSAT by 20%',
    impact: 4,
    effort: 2,
    insightsCount: 10,
    triaged: true,
  },
  {
    id: 'idea-11',
    title: 'Sustainability',
    horizon: 'no-value',
    priorityScore: 6,
    goal: 'increase-csat',
    bet: 'Increase adoption',
    impact: 4,
    effort: 5,
    insightsCount: 11,
    triaged: true,
  },
  {
    id: 'idea-12',
    title: 'Localization',
    horizon: 'no-value',
    priorityScore: 6,
    goal: 'differentiate',
    bet: 'Expand sales by 15%',
    impact: 4,
    effort: 4,
    insightsCount: 3,
    triaged: true,
  },
  {
    id: 'idea-13',
    title: 'Bulk CSV Importer for Legacy Trackers',
    horizon: 'no-value',
    priorityScore: 22,
    goal: 'increase-csat',
    bet: 'Increase adoption',
    impact: 4,
    effort: 2,
    insightsCount: 2,
    triaged: false,
    notes: 'Requested by two migrating engineering teams during discovery calls.',
  },
  {
    id: 'idea-14',
    title: 'Custom Audit Log Export Formats',
    horizon: 'no-value',
    priorityScore: 18,
    goal: 'improve-conversion',
    bet: 'Compliance and security',
    impact: 3,
    effort: 2,
    insightsCount: 1,
    triaged: false,
    notes: 'Helps enterprise procurement validate release approvals faster.',
  },
];

export const DEFAULT_RELEASE_VERSIONS: ReleaseVersion[] = [
  {
    id: 'rel-1',
    name: 'v1.0',
    description: 'Core counter service CRUD API, cloud HTTPS deployment, and persistent storage.',
    status: 'unreleased',
    releaseDate: '2026-12-10',
  },
  {
    id: 'rel-2',
    name: 'v1.1',
    description: 'Automated CI checks, Docker containerization, and linting enforcement.',
    status: 'unreleased',
    releaseDate: '2026-12-20',
  },
  {
    id: 'rel-3',
    name: 'v2.0',
    description: 'Multi-tenant dashboards, metrics exports, and advanced search capabilities.',
    status: 'unreleased',
    releaseDate: '2027-01-15',
  },
];

export const DEFAULT_JIRA_COMPONENTS: JiraComponent[] = [
  {
    id: 'comp-api',
    name: 'Counter API',
    description: 'HTTP CRUD handlers, validation, and OpenAPI specs.',
    lead: DEFAULT_USERNAME,
  },
  {
    id: 'comp-storage',
    name: 'Persistence',
    description: 'Durable counter storage adapters and restart recovery.',
    lead: 'priya-nair',
  },
  {
    id: 'comp-devops',
    name: 'CI/CD & Cloud',
    description: 'Docker image builds, automated linting, and cloud deploys.',
    lead: 'david-chen',
  },
  {
    id: 'comp-qa',
    name: 'QA & BDD Specs',
    description: 'Gherkin acceptance tests and regression verification.',
    lead: DEFAULT_USERNAME,
  },
];

export const DEFAULT_DEPLOYMENTS: DeploymentRecord[] = [
  {
    id: 'dep-1',
    version: 'v1.0',
    environment: 'production',
    status: 'succeeded',
    deployedBy: DEFAULT_USERNAME,
    deployedAt: '2026-12-09T15:20:00Z',
    commitRef: 'a4f92c1',
  },
  {
    id: 'dep-2',
    version: 'v1.1',
    environment: 'staging',
    status: 'succeeded',
    deployedBy: 'priya-nair',
    deployedAt: '2026-12-10T08:45:00Z',
    commitRef: 'c71d0be',
  },
  {
    id: 'dep-3',
    version: 'v1.1',
    environment: 'development',
    status: 'in-progress',
    deployedBy: 'david-chen',
    deployedAt: '2026-12-10T10:12:00Z',
    commitRef: 'e923fa4',
  },
];

export const DEFAULT_INCIDENTS: IncidentRecord[] = [
  {
    id: 'inc-1',
    key: 'INC-104',
    title: 'Elevated p95 latency on GET /counters list query',
    severity: 'sev-2',
    status: 'investigating',
    assignee: DEFAULT_USERNAME,
    service: 'Counter API',
    createdAt: '2026-12-10T07:30:00Z',
  },
  {
    id: 'inc-2',
    key: 'INC-103',
    title: 'Staging health check briefly timed out during secret rotation',
    severity: 'sev-3',
    status: 'resolved',
    assignee: 'david-chen',
    service: 'CI/CD & Cloud',
    createdAt: '2026-12-09T18:10:00Z',
  },
];

export const DEFAULT_SECURITY_ITEMS: SecurityCheckItem[] = [
  {
    id: 'sec-1',
    title: 'Enforce HTTPS TLS 1.3 across all public API routes',
    category: 'Transport Security',
    severity: 'high',
    status: 'resolved',
    owner: DEFAULT_USERNAME,
  },
  {
    id: 'sec-2',
    title: 'Rotate staging DB credentials automatically every 30 days',
    category: 'Secrets Management',
    severity: 'high',
    status: 'in-review',
    owner: 'david-chen',
  },
  {
    id: 'sec-3',
    title: 'Validate counter name path parameter length and charset',
    category: 'Input Validation',
    severity: 'medium',
    status: 'open',
    owner: 'priya-nair',
  },
  {
    id: 'sec-4',
    title: 'Pin Docker base image digest in production Dockerfile',
    category: 'Supply Chain',
    severity: 'low',
    status: 'open',
    owner: 'david-chen',
  },
];

export function createDefaultProjectState(): ProjectState {
  return {
    repoName: DEFAULT_REPO,
    githubUsername: DEFAULT_USERNAME,
    displayName: 'Jamal Ahmed',
    avatarUrl: AVATAR_ASSET_PATH,
    sprint: {
      title: DEFAULT_SPRINT_TITLE,
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      durationDays: 10,
      currentDay: 7,
    },
    epics: DEFAULT_EPICS.map((e) => ({ ...e })),
    versions: [...DEFAULT_VERSIONS],
    releaseVersions: DEFAULT_RELEASE_VERSIONS.map((v) => ({ ...v })),
    jiraComponents: DEFAULT_JIRA_COMPONENTS.map((c) => ({ ...c })),
    deployments: DEFAULT_DEPLOYMENTS.map((d) => ({ ...d })),
    incidents: DEFAULT_INCIDENTS.map((i) => ({ ...i })),
    securityItems: DEFAULT_SECURITY_ITEMS.map((s) => ({ ...s })),
    historicalSprints: DEFAULT_HISTORICAL_SPRINTS.map((s) => ({ ...s })),
    retrospectiveItems: DEFAULT_RETRO_ITEMS.map((item) => ({ ...item })),
    confluenceNotes: DEFAULT_CONFLUENCE_NOTES.map((n) => ({
      ...n,
      stamps: n.stamps ? { ...n.stamps } : undefined,
    })),
    wipLimits: { ...DEFAULT_WIP_LIMITS },
    sprintPlanningNotes: {},
    sprintPlanningChecks: {},
    roadmapIdeas: DEFAULT_ROADMAP_IDEAS.map((i) => ({ ...i })),
    productDiscoveryPublished: false,
    productDiscoveryComments: DEFAULT_DISCOVERY_COMMENTS.map((c) => ({ ...c })),
    userStoryTemplate: DEFAULT_USER_STORY_TEMPLATE,
    submittedRepoUrl: `https://github.com/${DEFAULT_USERNAME}/${DEFAULT_REPO}/blob/main/.github/ISSUE_TEMPLATE/user-story.md`,
    exportedProofs: {},
    stories: [
      {
        id: 'story-9',
        number: 9,
        requirementNum: 9,
        title: 'Automate continuous integration checks',
        column: 'product-backlog',
        labels: ['technical debt'],
        estimate: 3,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-cloud',
        componentId: 'comp-devops',
        issueType: 'task',
        priority: 'medium',
        version: 'v1.1',
        linkedBranches: 1,
        subtaskCount: 2,
        role: 'developer',
        need: 'automated CI linting and unit tests on every pull request',
        benefit: 'regressions are caught before merging to main',
        acceptanceCriteria: [
          {
            given: 'a pull request is opened against the main branch',
            when: 'the GitHub Actions workflow runs',
            then: 'linting and unit test results are reported on the commit status',
          },
        ],
      },
      {
        id: 'story-10',
        number: 10,
        requirementNum: 10,
        title: 'Containerize counter service with Docker',
        column: 'product-backlog',
        labels: ['technical debt'],
        estimate: 3,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-cloud',
        componentId: 'comp-devops',
        issueType: 'spike',
        priority: 'low',
        version: 'v1.1',
        linkedBranches: 0,
        subtaskCount: 1,
        role: 'DevOps engineer',
        need: 'a reproducible Dockerfile and container image build',
        benefit: 'the service runs identically across local and cloud environments',
        acceptanceCriteria: [
          {
            given: 'the repository contains a production Dockerfile',
            when: 'the Docker image is built and started on port 8080',
            then: 'the counter health endpoint returns HTTP 200 OK',
          },
        ],
      },
      {
        id: 'story-8',
        number: 8,
        requirementNum: 8,
        title: 'Persist counter values across service restarts',
        column: 'sprint-backlog',
        labels: ['enhancement'],
        estimate: 5,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-storage',
        componentId: 'comp-storage',
        issueType: 'story',
        priority: 'high',
        version: 'v1.0',
        linkedBranches: 1,
        subtaskCount: 3,
        role: 'service administrator',
        need: 'counters to be stored in persistent storage',
        benefit: 'active counts are never lost when the service restarts',
        acceptanceCriteria: [
          {
            given: 'a counter named "hits" has a value of 12',
            when: 'the counter service process restarts',
            then: 'reading "hits" still returns a value of 12',
          },
        ],
      },
      {
        id: 'story-6',
        number: 6,
        requirementNum: 6,
        title: 'List all counters in the service',
        column: 'in-progress',
        labels: ['enhancement'],
        estimate: 3,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-api',
        componentId: 'comp-api',
        issueType: 'story',
        priority: 'high',
        version: 'v1.0',
        linkedBranches: 2,
        subtaskCount: 2,
        flagged: true,
        role: 'service user',
        need: 'an endpoint to list every active counter',
        benefit: 'I can review all tracked counts in a single request',
        acceptanceCriteria: [
          {
            given: 'three counters exist in the service',
            when: 'I send a GET request to /counters',
            then: 'all three counters and their current values are returned',
          },
        ],
      },
      {
        id: 'story-7',
        number: 7,
        requirementNum: 7,
        title: 'Reset an existing counter back to zero',
        column: 'in-progress',
        labels: ['enhancement'],
        estimate: 2,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-api',
        componentId: 'comp-api',
        issueType: 'task',
        priority: 'medium',
        version: 'v1.0',
        linkedBranches: 1,
        subtaskCount: 1,
        role: 'service administrator',
        need: 'the ability to reset a counter to zero',
        benefit: 'I can start a fresh reporting cycle without deleting the counter',
        acceptanceCriteria: [
          {
            given: 'a counter named "downloads" has a value of 42',
            when: 'I trigger the reset endpoint for "downloads"',
            then: 'the counter value becomes 0 and returns HTTP 200 OK',
          },
        ],
      },
      {
        id: 'story-5',
        number: 5,
        requirementNum: 5,
        title: 'Read a single counter by name',
        column: 'review-qa',
        labels: ['enhancement'],
        estimate: 3,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-api',
        componentId: 'comp-qa',
        issueType: 'story',
        priority: 'high',
        version: 'v1.0',
        linkedBranches: 1,
        subtaskCount: 2,
        role: 'service user',
        need: 'the ability to retrieve a specific counter value',
        benefit: 'I can monitor progress on a single metric',
        acceptanceCriteria: [
          {
            given: 'a counter named "orders" exists with value 7',
            when: 'I request GET /counters/orders',
            then: 'the service returns JSON with name "orders" and value 7',
          },
        ],
      },
      {
        id: 'story-1',
        number: 1,
        requirementNum: 1,
        title: 'Create a service that has a counter',
        column: 'done',
        labels: ['enhancement'],
        estimate: 5,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-api',
        componentId: 'comp-api',
        issueType: 'story',
        priority: 'highest',
        version: 'v1.0',
        linkedBranches: 2,
        subtaskCount: 3,
        role: 'user',
        need: 'a service that has a counter',
        benefit: 'I can keep track of how many times an event occurred',
        completedDay: 2,
        acceptanceCriteria: [
          {
            given: 'the counter service is running',
            when: 'I create a new counter named "visits"',
            then: 'the counter is initialized with a value of 0',
          },
        ],
      },
      {
        id: 'story-2',
        number: 2,
        requirementNum: 2,
        title: 'Deploy counter service to the cloud',
        column: 'done',
        labels: ['enhancement'],
        estimate: 5,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-cloud',
        componentId: 'comp-devops',
        issueType: 'task',
        priority: 'high',
        version: 'v1.0',
        linkedBranches: 2,
        subtaskCount: 2,
        role: 'product owner',
        need: 'the counter service deployed to a cloud environment',
        benefit: 'users can access the API over HTTPS from anywhere',
        completedDay: 3,
        acceptanceCriteria: [
          {
            given: 'the counter service build passes all tests',
            when: 'the release is deployed to the cloud platform',
            then: 'the public URL responds to health check requests with HTTP 200',
          },
        ],
      },
      {
        id: 'story-3',
        number: 3,
        requirementNum: 3,
        title: 'Remove a counter from the service',
        column: 'done',
        labels: ['enhancement'],
        estimate: 3,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-api',
        componentId: 'comp-api',
        issueType: 'story',
        priority: 'medium',
        version: 'v1.0',
        linkedBranches: 1,
        subtaskCount: 1,
        role: 'service administrator',
        need: 'the ability to delete an obsolete counter',
        benefit: 'unused counters do not clutter the system',
        completedDay: 5,
        acceptanceCriteria: [
          {
            given: 'a counter named "legacy" exists in the service',
            when: 'I send a DELETE request to /counters/legacy',
            then: 'the counter is removed and subsequent reads return HTTP 404',
          },
        ],
      },
      {
        id: 'story-4',
        number: 4,
        requirementNum: 4,
        title: 'Update a counter to a new value',
        column: 'done',
        labels: ['enhancement'],
        estimate: 8,
        sprint: DEFAULT_SPRINT_TITLE,
        assignee: DEFAULT_USERNAME,
        epicId: 'epic-api',
        componentId: 'comp-api',
        issueType: 'story',
        priority: 'highest',
        version: 'v1.0',
        linkedBranches: 3,
        subtaskCount: 4,
        role: 'service user',
        need: 'the ability to increment or update an existing counter',
        benefit: 'the stored count stays accurate as events happen',
        completedDay: 7,
        acceptanceCriteria: [
          {
            given: 'a counter named "visits" currently has a value of 1',
            when: 'I send a PUT request to increment "visits"',
            then: 'the counter value increases to 2 and returns HTTP 200 OK',
          },
        ],
      },
    ],
  };
}
