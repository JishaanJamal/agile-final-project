import { ColumnMeta, ProjectState, StoryLabel } from '../types/agile';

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

export const AVAILABLE_LABELS: {
  id: StoryLabel;
  label: string;
  swatch: string;
  text: string;
  bg: string;
  border: string;
}[] = [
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
