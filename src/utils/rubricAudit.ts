import { ProjectState, TaskAuditResult } from '../types/agile';
import { KANBAN_COLUMNS } from '../data/defaultProject';

export interface TemplateValidation {
  hasValidGithubUrl: boolean;
  hasTemplatePath: boolean;
  hasAsA: boolean;
  hasINeed: boolean;
  hasSoThat: boolean;
  hasUserStoryFormat: boolean;
  hasGiven: boolean;
  hasWhen: boolean;
  hasThen: boolean;
  hasGherkinFormat: boolean;
}

export function validateUserStoryTemplate(
  template: string,
  repoUrl: string
): TemplateValidation {
  const normalizedUrl = repoUrl.trim();
  const hasValidGithubUrl =
    /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/.test(
      normalizedUrl
    );
  const hasTemplatePath =
    /\/blob\/[^/]+\/\.github\/ISSUE_TEMPLATE\/user-story\.md$/i.test(
      normalizedUrl
    );

  const hasAsA = /\bas\s+a\b/i.test(template);
  const hasINeed = /\bi\s+need\b/i.test(template);
  const hasSoThat = /\bso\s+that\b/i.test(template);
  const hasUserStoryFormat = hasAsA && hasINeed && hasSoThat;

  const hasGiven = /\bgiven\b/i.test(template);
  const hasWhen = /\bwhen\b/i.test(template);
  const hasThen = /\bthen\b/i.test(template);
  const hasGherkinFormat = hasGiven && hasWhen && hasThen;

  return {
    hasValidGithubUrl,
    hasTemplatePath,
    hasAsA,
    hasINeed,
    hasSoThat,
    hasUserStoryFormat,
    hasGiven,
    hasWhen,
    hasThen,
    hasGherkinFormat,
  };
}

export interface BurndownPoint {
  day: number;
  label: string;
  idealRemaining: number;
  actualRemaining: number | null;
  completedOnDay: number;
}

export function computeBurndownSeries(state: ProjectState): {
  totalPoints: number;
  completedPoints: number;
  remainingPoints: number;
  series: BurndownPoint[];
} {
  const sprintStories = state.stories.filter(
    (s) => s.sprint === state.sprint.title && (s.estimate ?? 0) > 0
  );
  const allEstimatedStories =
    sprintStories.length > 0
      ? sprintStories
      : state.stories.filter((s) => (s.estimate ?? 0) > 0);

  const totalPoints = allEstimatedStories.reduce(
    (sum, s) => sum + (s.estimate ?? 0),
    0
  );
  const doneStories = allEstimatedStories.filter((s) => s.column === 'done');
  const completedPoints = doneStories.reduce(
    (sum, s) => sum + (s.estimate ?? 0),
    0
  );
  const remainingPoints = Math.max(0, totalPoints - completedPoints);

  const duration = Math.max(2, state.sprint.durationDays);
  const currentDay = Math.min(duration, Math.max(1, state.sprint.currentDay));

  const series: BurndownPoint[] = [];
  for (let day = 1; day <= duration; day++) {
    const idealRemaining = Number(
      (totalPoints - ((day - 1) / (duration - 1)) * totalPoints).toFixed(1)
    );

    if (day > currentDay) {
      series.push({
        day,
        label: `Day ${day}`,
        idealRemaining,
        actualRemaining: null,
        completedOnDay: 0,
      });
      continue;
    }

    const doneUpToDay = doneStories
      .filter((s) => {
        const cDay = s.completedDay ?? currentDay;
        return cDay <= day;
      })
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);

    const completedOnDay = doneStories
      .filter((s) => (s.completedDay ?? currentDay) === day)
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);

    series.push({
      day,
      label: `Day ${day}`,
      idealRemaining,
      actualRemaining: Math.max(0, totalPoints - doneUpToDay),
      completedOnDay,
    });
  }

  return {
    totalPoints,
    completedPoints,
    remainingPoints,
    series,
  };
}

export function auditProjectRubric(state: ProjectState): {
  tasks: TaskAuditResult[];
  earnedPoints: number;
  totalPoints: number;
  passedTasks: number;
} {
  const { stories, sprint } = state;

  // Task 1 (1 pt): Kanban board with all 5 columns
  const nonEmptyCols = KANBAN_COLUMNS.filter((col) =>
    stories.some((s) => s.column === col.id)
  );
  const t1Pass = KANBAN_COLUMNS.length === 5 && stories.length > 0;

  // Task 2 (2 pts): All stories across all 5 columns have at least one label
  const unlabeledStories = stories.filter((s) => s.labels.length === 0);
  const t2Pass = stories.length > 0 && unlabeledStories.length === 0;

  // Task 3 (5 pts): GitHub URL + .github/ISSUE_TEMPLATE/user-story.md (1 pt) + As a/I need/So that (2 pts) + Given/When/Then (2 pts)
  const tpl = validateUserStoryTemplate(
    state.userStoryTemplate,
    state.submittedRepoUrl
  );
  const t3PathPts = tpl.hasValidGithubUrl && tpl.hasTemplatePath ? 1 : 0;
  const t3StoryPts = tpl.hasUserStoryFormat ? 2 : 0;
  const t3GherkinPts = tpl.hasGherkinFormat ? 2 : 0;
  const t3Earned = t3PathPts + t3StoryPts + t3GherkinPts;
  const t3Pass = t3Earned === 5;

  // Task 4 (2 pts): Requirements 9 and 10 labeled as technical debt
  const req9 = stories.find((s) => s.requirementNum === 9 || s.number === 9);
  const req10 = stories.find((s) => s.requirementNum === 10 || s.number === 10);
  const req9HasDebt = Boolean(req9?.labels.includes('technical debt'));
  const req10HasDebt = Boolean(req10?.labels.includes('technical debt'));
  const t4Pass = req9HasDebt && req10HasDebt;

  // Task 5 (2 pts): Sprint or Milestone created with a clear, meaningful title
  const t5Pass = sprint.title.trim().length >= 4;

  // Task 6 (2 pts): Estimates assigned to all stories in In Progress and Done
  const inProgAndDone = stories.filter(
    (s) => s.column === 'in-progress' || s.column === 'done'
  );
  const missingEstimates = inProgAndDone.filter(
    (s) => s.estimate === null || s.estimate <= 0
  );
  const t6Pass = inProgAndDone.length > 0 && missingEstimates.length === 0;

  // Task 7 (2 pts): All stories assigned to yourself
  const username = state.githubUsername.trim();
  const unassignedStories = stories.filter(
    (s) => !s.assignee || s.assignee.trim() !== username
  );
  const t7Pass =
    stories.length > 0 && username.length > 0 && unassignedStories.length === 0;

  // Task 8 (2 pts): Sprint/Milestone assigned to all stories across In Progress & Done (and non-empty columns)
  const missingSprintInActive = inProgAndDone.filter(
    (s) => !s.sprint || s.sprint !== sprint.title
  );
  const missingSprintAll = stories.filter(
    (s) => !s.sprint || s.sprint !== sprint.title
  );
  const t8Pass =
    t5Pass &&
    inProgAndDone.length > 0 &&
    missingSprintInActive.length === 0 &&
    missingSprintAll.length === 0;

  // Task 9 (2 pts): Burndown chart exists for the Sprint showing story progress
  const burndown = computeBurndownSeries(state);
  const t9Pass =
    t5Pass && burndown.totalPoints > 0 && burndown.completedPoints > 0;

  const tasks: TaskAuditResult[] = [
    {
      taskNumber: 1,
      title: 'Kanban Board Overview',
      pointsPossible: 1,
      pointsEarned: t1Pass ? 1 : 0,
      passed: t1Pass,
      screenshotBaseName: '01-kanban-board',
      deliveryType: 'screenshot',
      lens: 'task-1',
      targetView: 'board',
      summary: `${KANBAN_COLUMNS.length} visible columns (${nonEmptyCols.length} populated) with ${stories.length} stories.`,
      subChecks: [
        {
          id: 't1-cols',
          label: 'All 5 Kanban columns present and visible',
          points: 1,
          passed: t1Pass,
          detail:
            'Product Backlog, Sprint Backlog, In Progress, Review/QA, Done',
        },
      ],
    },
    {
      taskNumber: 2,
      title: 'Labels Across All Columns',
      pointsPossible: 2,
      pointsEarned: t2Pass ? 2 : 0,
      passed: t2Pass,
      screenshotBaseName: '02-product-backlog',
      deliveryType: 'screenshot',
      lens: 'task-2',
      targetView: 'board',
      summary: t2Pass
        ? `All ${stories.length} stories across all 5 columns have labels applied.`
        : `${unlabeledStories.length} story(ies) missing a label (${unlabeledStories.map((s) => `#${s.number}`).join(', ')}).`,
      subChecks: [
        {
          id: 't2-labels',
          label: 'Every story has at least one label applied',
          points: 2,
          passed: t2Pass,
          detail: t2Pass
            ? 'All stories labeled'
            : `Missing labels on ${unlabeledStories.map((s) => `#${s.number}`).join(', ')}`,
        },
      ],
    },
    {
      taskNumber: 3,
      title: 'User Story Template & GitHub URL',
      pointsPossible: 5,
      pointsEarned: t3Earned,
      passed: t3Pass,
      deliveryType: 'url',
      targetView: 'template',
      summary: t3Pass
        ? 'Valid .github/ISSUE_TEMPLATE/user-story.md URL, story format, and Gherkin syntax verified.'
        : 'Review repository URL, user story structure, or Gherkin acceptance criteria.',
      subChecks: [
        {
          id: 't3-path',
          label: '.github/ISSUE_TEMPLATE/user-story.md in public GitHub URL',
          points: 1,
          passed: t3PathPts === 1,
          detail:
            t3PathPts === 1
              ? state.submittedRepoUrl
              : 'Must point to github.com/.../.github/ISSUE_TEMPLATE/user-story.md',
        },
        {
          id: 't3-story',
          label: 'User story follows "As a... I need... So that..."',
          points: 2,
          passed: t3StoryPts === 2,
          detail:
            t3StoryPts === 2
              ? 'All three clauses detected'
              : 'Missing one or more of: As a, I need, So that',
        },
        {
          id: 't3-gherkin',
          label: 'Acceptance criteria use Gherkin "Given... When... Then..."',
          points: 2,
          passed: t3GherkinPts === 2,
          detail:
            t3GherkinPts === 2
              ? 'Given / When / Then clauses detected'
              : 'Missing one or more of: Given, When, Then',
        },
      ],
    },
    {
      taskNumber: 4,
      title: 'Technical Debt Labels (Req 9 & 10)',
      pointsPossible: 2,
      pointsEarned: t4Pass ? 2 : 0,
      passed: t4Pass,
      screenshotBaseName: '04-labeled-technical-debt',
      deliveryType: 'screenshot',
      lens: 'task-4',
      targetView: 'board',
      summary: t4Pass
        ? 'Stories #9 and #10 are both labeled as technical debt.'
        : 'Ensure both Requirement #9 and Requirement #10 include the "technical debt" label.',
      subChecks: [
        {
          id: 't4-req9',
          label: 'Requirement #9 labeled as technical debt',
          points: 1,
          passed: req9HasDebt,
          detail: req9 ? `#${req9.number} ${req9.title}` : 'Story #9 not found',
        },
        {
          id: 't4-req10',
          label: 'Requirement #10 labeled as technical debt',
          points: 1,
          passed: req10HasDebt,
          detail: req10
            ? `#${req10.number} ${req10.title}`
            : 'Story #10 not found',
        },
      ],
    },
    {
      taskNumber: 5,
      title: 'Sprint / Milestone Created',
      pointsPossible: 2,
      pointsEarned: t5Pass ? 2 : 0,
      passed: t5Pass,
      screenshotBaseName: '05-sprint-created',
      deliveryType: 'screenshot',
      lens: 'task-5',
      targetView: 'board',
      summary: t5Pass
        ? `Active milestone configured: "${sprint.title}".`
        : 'Enter a clear, meaningful Sprint or Milestone title.',
      subChecks: [
        {
          id: 't5-title',
          label: 'Sprint / Milestone has a clear, meaningful title',
          points: 2,
          passed: t5Pass,
          detail: sprint.title || 'No sprint title configured',
        },
      ],
    },
    {
      taskNumber: 6,
      title: 'Story Point Estimates Assigned',
      pointsPossible: 2,
      pointsEarned: t6Pass ? 2 : 0,
      passed: t6Pass,
      screenshotBaseName: '06-estimate-assigned',
      deliveryType: 'screenshot',
      lens: 'task-6',
      targetView: 'board',
      summary: t6Pass
        ? `All ${inProgAndDone.length} stories in In Progress and Done have story point estimates.`
        : `${missingEstimates.length} story(ies) in In Progress / Done missing estimates.`,
      subChecks: [
        {
          id: 't6-est',
          label: 'Estimates assigned across In Progress and Done columns',
          points: 2,
          passed: t6Pass,
          detail: t6Pass
            ? `${inProgAndDone.reduce((a, b) => a + (b.estimate ?? 0), 0)} total points estimated in In Progress + Done`
            : `Missing estimates on ${missingEstimates.map((s) => `#${s.number}`).join(', ')}`,
        },
      ],
    },
    {
      taskNumber: 7,
      title: 'Stories Assigned to Yourself',
      pointsPossible: 2,
      pointsEarned: t7Pass ? 2 : 0,
      passed: t7Pass,
      screenshotBaseName: '07-assigned-yourself',
      deliveryType: 'screenshot',
      lens: 'task-7',
      targetView: 'board',
      summary: t7Pass
        ? `All ${stories.length} stories are assigned to @${username}.`
        : `${unassignedStories.length} story(ies) not assigned to @${username || 'you'}.`,
      subChecks: [
        {
          id: 't7-assignee',
          label: `All stories assigned to @${username || 'you'}`,
          points: 2,
          passed: t7Pass,
          detail: t7Pass
            ? `Assigned across all active and backlog columns`
            : `Unassigned or different owner on ${unassignedStories.map((s) => `#${s.number}`).join(', ')}`,
        },
      ],
    },
    {
      taskNumber: 8,
      title: 'Sprint Assigned Across Stories',
      pointsPossible: 2,
      pointsEarned: t8Pass ? 2 : 0,
      passed: t8Pass,
      screenshotBaseName: '08-sprint-assigned',
      deliveryType: 'screenshot',
      lens: 'task-8',
      targetView: 'board',
      summary: t8Pass
        ? `All ${stories.length} stories are linked to "${sprint.title}".`
        : `${missingSprintAll.length} story(ies) not assigned to "${sprint.title}".`,
      subChecks: [
        {
          id: 't8-sprint',
          label: 'Sprint assigned across In Progress, Done, and non-empty columns',
          points: 2,
          passed: t8Pass,
          detail: t8Pass
            ? `${stories.length}/${stories.length} stories assigned`
            : `Missing sprint on ${missingSprintAll.map((s) => `#${s.number}`).join(', ')}`,
        },
      ],
    },
    {
      taskNumber: 9,
      title: 'Sprint Burndown Chart',
      pointsPossible: 2,
      pointsEarned: t9Pass ? 2 : 0,
      passed: t9Pass,
      screenshotBaseName: '09-burndown-chart',
      deliveryType: 'screenshot',
      targetView: 'burndown',
      summary: t9Pass
        ? `${burndown.completedPoints} of ${burndown.totalPoints} story points burned down (${burndown.remainingPoints} remaining).`
        : 'Complete at least one estimated story in Done to plot sprint progress.',
      subChecks: [
        {
          id: 't9-chart',
          label: 'Burndown chart tracks ideal vs. actual remaining story points',
          points: 2,
          passed: t9Pass,
          detail: `${burndown.completedPoints}/${burndown.totalPoints} pts completed by Day ${sprint.currentDay}`,
        },
      ],
    },
  ];

  const earnedPoints = tasks.reduce((sum, t) => sum + t.pointsEarned, 0);
  const totalPoints = tasks.reduce((sum, t) => sum + t.pointsPossible, 0);
  const passedTasks = tasks.filter((t) => t.passed).length;

  return {
    tasks,
    earnedPoints,
    totalPoints,
    passedTasks,
  };
}
