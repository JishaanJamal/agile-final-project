import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Component,
  GitBranch,
  GitPullRequest,
  Plus,
  Rocket,
  ShieldCheck,
  Siren,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_DEPLOYMENTS,
  DEFAULT_EPICS,
  DEFAULT_INCIDENTS,
  DEFAULT_JIRA_COMPONENTS,
  DEFAULT_RELEASE_VERSIONS,
  DEFAULT_ROADMAP_IDEAS,
  DEFAULT_SECURITY_ITEMS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  DeployEnvironment,
  DeployStatus,
  DeploymentRecord,
  IncidentRecord,
  IncidentSeverity,
  IncidentStatus,
  JiraComponent,
  ProjectState,
  SecurityCheckItem,
  UserStory,
} from '../types/agile';
import { IssueTypeIcon, getIssueKey } from './IssueMetaIcons';

/* ----------------------------- 1. SUMMARY ----------------------------- */
export const JiraSummaryView: React.FC<{
  project: ProjectState;
  onNavigate: (sub: string) => void;
  onSelectStory: (story: UserStory) => void;
}> = ({ project, onNavigate, onSelectStory }) => {
  const totalIssues = project.stories.length;
  const doneCount = project.stories.filter((s) => s.column === 'done').length;
  const inProgressCount = project.stories.filter(
    (s) => s.column === 'in-progress' || s.column === 'review-qa'
  ).length;
  const flaggedCount = project.stories.filter((s) => s.flagged).length;
  const totalPoints = project.stories.reduce(
    (sum, s) => sum + (s.estimate ?? 0),
    0
  );
  const donePoints = project.stories
    .filter((s) => s.column === 'done')
    .reduce((sum, s) => sum + (s.estimate ?? 0), 0);

  const epics = project.epics ?? DEFAULT_EPICS;
  const ideas = project.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS;
  const releases = project.releaseVersions ?? DEFAULT_RELEASE_VERSIONS;
  const incidents = project.incidents ?? DEFAULT_INCIDENTS;
  const openIncidents = incidents.filter((i) => i.status !== 'resolved').length;
  const deployments = project.deployments ?? DEFAULT_DEPLOYMENTS;

  const statusBreakdown = KANBAN_COLUMNS.map((col) => {
    const count = project.stories.filter((s) => s.column === col.id).length;
    return {
      ...col,
      count,
      pct: totalIssues > 0 ? Math.round((count / totalIssues) * 100) : 0,
    };
  });

  const BAR_COLORS: Record<string, string> = {
    'product-backlog': 'bg-slate-400',
    'sprint-backlog': 'bg-sky-500',
    'in-progress': 'bg-blue-700',
    'review-qa': 'bg-violet-600',
    done: 'bg-emerald-600',
  };

  return (
    <div className="p-6 space-y-6 max-w-[1380px] mx-auto">
      <div>
        <div className="text-xs text-slate-500">
          Projects / <span className="font-mono">{project.repoName}</span>
        </div>
        <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
          Project Summary
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          End-to-end snapshot across planning, development, discovery, and
          operations for {project.sprint.title}.
        </p>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: 'Issues Done',
            value: `${doneCount} / ${totalIssues}`,
            sub: `${donePoints} of ${totalPoints} pts completed`,
            action: () => onNavigate('issues'),
          },
          {
            label: 'In Flight',
            value: `${inProgressCount}`,
            sub: `${flaggedCount} flagged / blocked`,
            action: () => onNavigate('board'),
          },
          {
            label: 'Discovery Ideas',
            value: `${ideas.length}`,
            sub: `${ideas.filter((i) => i.triaged === false).length} awaiting triage`,
            action: () => onNavigate('roadmap'),
          },
          {
            label: 'Ops & Releases',
            value: `${releases.filter((r) => r.status === 'released').length} / ${releases.length}`,
            sub: `${openIncidents} open incident${openIncidents === 1 ? '' : 's'} · ${deployments.length} deploys`,
            action: () => onNavigate('deployments'),
          },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={card.action}
            className="text-left rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400 transition-colors space-y-1"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {card.label}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {card.value}
            </div>
            <div className="text-xs text-slate-500">{card.sub}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Status overview */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Status Overview
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('board')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Open board
            </button>
          </div>
          <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-100">
            {statusBreakdown.map((col) => (
              <div
                key={col.id}
                className={BAR_COLORS[col.id]}
                style={{ width: `${col.pct}%` }}
                title={`${col.title}: ${col.count}`}
              />
            ))}
          </div>
          <div className="space-y-2">
            {statusBreakdown.map((col) => (
              <div
                key={col.id}
                className="flex items-center justify-between text-xs"
              >
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <span
                    className={`w-2.5 h-2.5 rounded-xs ${BAR_COLORS[col.id]}`}
                  />
                  {col.title}
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {col.count} ({col.pct}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Epic progress */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Epic Progress
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('backlog')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              View backlog
            </button>
          </div>
          <div className="space-y-3">
            {epics.map((epic) => {
              const linked = project.stories.filter(
                (s) => s.epicId === epic.id
              );
              const done = linked.filter((s) => s.column === 'done').length;
              const pct =
                linked.length > 0 ? Math.round((done / linked.length) * 100) : 0;
              return (
                <div key={epic.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900">
                      <span className="font-mono text-slate-500 mr-1.5">
                        {epic.key}
                      </span>
                      {epic.title}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Issues table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Active Work Queue
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('issues')}
            className="text-xs font-medium text-blue-700 hover:underline"
          >
            View all issues
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {project.stories.slice(0, 6).map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => onSelectStory(story)}
              className="w-full px-5 py-2.5 flex items-center justify-between gap-4 hover:bg-blue-50/40 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <IssueTypeIcon type={story.issueType} />
                <span className="font-mono text-xs text-slate-500 shrink-0">
                  {getIssueKey(project.repoName, story.number)}
                </span>
                <span className="text-xs font-medium text-slate-900 truncate">
                  {story.title}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-[11px]">
                <span className="capitalize px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                  {story.column.replace('-', ' ')}
                </span>
                <span className="font-mono text-slate-500 w-10 text-right">
                  {story.estimate ?? 0} pt
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

/* ----------------------------- 2. COMPONENTS ----------------------------- */
export const JiraComponentsView: React.FC<{
  project: ProjectState;
  onAddComponent: (comp: Omit<JiraComponent, 'id'>) => void;
  onDeleteComponent: (compId: string) => void;
  onAssignStoryComponent: (storyId: string, compId: string | undefined) => void;
  onSelectStory: (story: UserStory) => void;
}> = ({
  project,
  onAddComponent,
  onDeleteComponent,
  onAssignStoryComponent,
  onSelectStory,
}) => {
  const components = project.jiraComponents ?? DEFAULT_JIRA_COMPONENTS;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [lead, setLead] = useState(project.githubUsername);
  const [showForm, setShowForm] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddComponent({
      name: name.trim(),
      description: description.trim() || 'Project component.',
      lead: lead.trim() || project.githubUsername,
    });
    setName('');
    setDescription('');
    setShowForm(false);
  };

  return (
    <div className="p-6 space-y-5 max-w-[1380px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
            <Component className="w-5 h-5 text-blue-700" />
            Components
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Group issues by subsystem or service and assign component leads.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
        >
          <Plus className="w-3.5 h-3.5" />
          Create component
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Notifications"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Subsystem ownership scope"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Lead
              </label>
              <input
                type="text"
                value={lead}
                onChange={(e) => setLead(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
            >
              Add
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="px-4 py-3">Component</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Component Lead</th>
              <th className="px-4 py-3">Issues</th>
              <th className="px-4 py-3 w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {components.map((comp) => {
              const linked = project.stories.filter(
                (s) => s.componentId === comp.id
              );
              return (
                <tr key={comp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {comp.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {comp.description}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700">
                    @{comp.lead}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700">
                    {linked.length} issues
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteComponent(comp.id)}
                      aria-label={`Delete ${comp.name}`}
                      className="p-1 text-slate-300 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Quick issue-to-component mapping table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-700">
          Assign Issues to Components
        </div>
        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
          {project.stories.map((story) => (
            <div
              key={story.id}
              className="px-4 py-2 flex items-center justify-between gap-4 text-xs"
            >
              <button
                type="button"
                onClick={() => onSelectStory(story)}
                className="flex items-center gap-2 min-w-0 text-left hover:text-blue-700"
              >
                <IssueTypeIcon type={story.issueType} />
                <span className="font-mono text-slate-500">
                  {getIssueKey(project.repoName, story.number)}
                </span>
                <span className="truncate font-medium text-slate-900">
                  {story.title}
                </span>
              </button>
              <select
                value={story.componentId ?? ''}
                onChange={(e) =>
                  onAssignStoryComponent(
                    story.id,
                    e.target.value || undefined
                  )
                }
                aria-label={`Component for ${story.title}`}
                className="px-2 py-1 text-xs bg-white border border-slate-200 rounded"
              >
                <option value="">Unassigned</option>
                {components.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ----------------------------- 3. CODE ----------------------------- */
export const JiraCodeView: React.FC<{
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
}> = ({ project, onSelectStory }) => {
  const branches = useMemo(() => {
    return project.stories
      .filter((s) => (s.linkedBranches ?? 0) > 0)
      .map((s) => {
        const key = getIssueKey(project.repoName, s.number);
        const slug = s.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
          .slice(0, 28);
        return {
          story: s,
          branch: `${s.issueType === 'bug' ? 'fix' : 'feat'}/${key.toLowerCase()}-${slug}`,
          prState:
            s.column === 'done'
              ? 'Merged'
              : s.column === 'review-qa'
                ? 'Open · Review'
                : 'Draft',
        };
      });
  }, [project.stories, project.repoName]);

  const totalBranches = project.stories.reduce(
    (sum, s) => sum + (s.linkedBranches ?? 0),
    0
  );

  return (
    <div className="p-6 space-y-5 max-w-[1380px] mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
          <Code2 className="w-5 h-5 text-blue-700" />
          Code &amp; Linked Branches
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Repository <span className="font-mono">{project.githubUsername}/{project.repoName}</span> ·{' '}
          {totalBranches} linked branches across {branches.length} active issues.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Pull Request</th>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Links</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branches.map(({ story, branch, prState }) => (
                <tr key={story.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectStory(story)}
                      className="flex items-center gap-2 text-left hover:text-blue-700"
                    >
                      <IssueTypeIcon type={story.issueType} />
                      <span className="font-mono text-slate-500">
                        {getIssueKey(project.repoName, story.number)}
                      </span>
                      <span className="font-medium text-slate-900">
                        {story.title}
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5 text-slate-400" />
                      {branch}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-[11px] ${
                        prState === 'Merged'
                          ? 'bg-emerald-100 text-emerald-800'
                          : prState.startsWith('Open')
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <GitPullRequest className="w-3 h-3" />
                      {prState}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600">
                    {story.version ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600">
                    {story.linkedBranches}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ----------------------------- 4. SECURITY ----------------------------- */
export const JiraSecurityView: React.FC<{
  project: ProjectState;
  onAddSecurityItem: (item: Omit<SecurityCheckItem, 'id'>) => void;
  onUpdateSecurityStatus: (
    id: string,
    status: SecurityCheckItem['status']
  ) => void;
  onDeleteSecurityItem: (id: string) => void;
}> = ({
  project,
  onAddSecurityItem,
  onUpdateSecurityStatus,
  onDeleteSecurityItem,
}) => {
  const items = project.securityItems ?? DEFAULT_SECURITY_ITEMS;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Input Validation');
  const [severity, setSeverity] = useState<SecurityCheckItem['severity']>('medium');

  const resolvedCount = items.filter((i) => i.status === 'resolved').length;

  return (
    <div className="p-6 space-y-5 max-w-[1380px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-700" />
            Security Readiness
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track vulnerability checks and release compliance ({resolvedCount} of{' '}
            {items.length} resolved).
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onAddSecurityItem({
            title: title.trim(),
            category,
            severity,
            status: 'open',
            owner: project.githubUsername,
          });
          setTitle('');
        }}
        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-6">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Security check / finding
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Enable rate limiting on POST /counters"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option>Transport Security</option>
            <option>Secrets Management</option>
            <option>Input Validation</option>
            <option>Supply Chain</option>
            <option>Access Control</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Severity
          </label>
          <select
            value={severity}
            onChange={(e) =>
              setSeverity(e.target.value as SecurityCheckItem['severity'])
            }
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <button
          type="submit"
          className="md:col-span-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
        >
          Add
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="px-4 py-3">Check</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-900">
                  {item.title}
                </td>
                <td className="px-4 py-3 text-slate-600">{item.category}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded uppercase text-[10.5px] font-bold ${
                      item.severity === 'high'
                        ? 'bg-rose-100 text-rose-800'
                        : item.severity === 'medium'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.severity}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-slate-600">
                  @{item.owner}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={item.status}
                    onChange={(e) =>
                      onUpdateSecurityStatus(
                        item.id,
                        e.target.value as SecurityCheckItem['status']
                      )
                    }
                    className="px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                  >
                    <option value="open">Open</option>
                    <option value="in-review">In review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDeleteSecurityItem(item.id)}
                    aria-label="Delete security item"
                    className="p-1 text-slate-300 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ----------------------------- 5. DEPLOYMENTS ----------------------------- */
export const JiraDeploymentsView: React.FC<{
  project: ProjectState;
  onAddDeployment: (dep: Omit<DeploymentRecord, 'id' | 'deployedAt'>) => void;
  onUpdateDeploymentStatus: (id: string, status: DeployStatus) => void;
}> = ({ project, onAddDeployment, onUpdateDeploymentStatus }) => {
  const deployments = project.deployments ?? DEFAULT_DEPLOYMENTS;
  const releases = project.releaseVersions ?? DEFAULT_RELEASE_VERSIONS;

  const [version, setVersion] = useState(releases[0]?.name ?? 'v1.0');
  const [environment, setEnvironment] =
    useState<DeployEnvironment>('staging');
  const [commitRef, setCommitRef] = useState('main@head');

  return (
    <div className="p-6 space-y-5 max-w-[1380px] mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
          <Rocket className="w-5 h-5 text-blue-700" />
          Deployments Pipeline
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Track release promotions across Development, Staging, and Production.
        </p>
      </div>

      {/* Environment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['development', 'staging', 'production'] as DeployEnvironment[]).map(
          (env) => {
            const latest = deployments.find((d) => d.environment === env);
            return (
              <div
                key={env}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {env}
                  </span>
                  {latest && (
                    <span
                      className={`px-2 py-0.5 rounded text-[10.5px] font-semibold capitalize ${
                        latest.status === 'succeeded'
                          ? 'bg-emerald-100 text-emerald-800'
                          : latest.status === 'in-progress'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {latest.status}
                    </span>
                  )}
                </div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {latest ? latest.version : 'Not deployed'}
                </div>
                {latest && (
                  <div className="text-[11px] text-slate-500 font-mono">
                    {latest.commitRef} · @{latest.deployedBy}
                  </div>
                )}
              </div>
            );
          }
        )}
      </div>

      {/* Record Deployment */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAddDeployment({
            version,
            environment,
            status: 'succeeded',
            deployedBy: project.githubUsername,
            commitRef: commitRef.trim() || 'main',
          });
        }}
        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Release Version
          </label>
          <select
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          >
            {releases.map((r) => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Environment
          </label>
          <select
            value={environment}
            onChange={(e) =>
              setEnvironment(e.target.value as DeployEnvironment)
            }
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md capitalize"
          >
            <option value="development">Development</option>
            <option value="staging">Staging</option>
            <option value="production">Production</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Commit / Ref
          </label>
          <input
            type="text"
            value={commitRef}
            onChange={(e) => setCommitRef(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
          />
        </div>
        <button
          type="submit"
          className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
        >
          Log Deployment
        </button>
      </form>

      {/* Deployment History */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="px-4 py-3">Version</th>
              <th className="px-4 py-3">Environment</th>
              <th className="px-4 py-3">Commit</th>
              <th className="px-4 py-3">Deployed By</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {deployments.map((dep) => (
              <tr key={dep.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono font-bold text-slate-900">
                  {dep.version}
                </td>
                <td className="px-4 py-3 capitalize text-slate-700">
                  {dep.environment}
                </td>
                <td className="px-4 py-3 font-mono text-slate-600">
                  {dep.commitRef}
                </td>
                <td className="px-4 py-3 font-mono text-slate-600">
                  @{dep.deployedBy}
                </td>
                <td className="px-4 py-3 text-slate-500">
                  {new Date(dep.deployedAt).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={dep.status}
                    onChange={(e) =>
                      onUpdateDeploymentStatus(
                        dep.id,
                        e.target.value as DeployStatus
                      )
                    }
                    className="px-2 py-1 text-xs bg-white border border-slate-200 rounded"
                  >
                    <option value="succeeded">Succeeded</option>
                    <option value="in-progress">In progress</option>
                    <option value="rolled-back">Rolled back</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ----------------------------- 6. INCIDENTS & ON-CALL ----------------------------- */
export const JiraIncidentsView: React.FC<{
  project: ProjectState;
  onAddIncident: (inc: Omit<IncidentRecord, 'id' | 'key' | 'createdAt'>) => void;
  onUpdateIncidentStatus: (id: string, status: IncidentStatus) => void;
  onDeleteIncident: (id: string) => void;
}> = ({
  project,
  onAddIncident,
  onUpdateIncidentStatus,
  onDeleteIncident,
}) => {
  const incidents = project.incidents ?? DEFAULT_INCIDENTS;
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<IncidentSeverity>('sev-2');
  const [service, setService] = useState('Counter API');

  return (
    <div className="p-6 space-y-5 max-w-[1380px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
            <Siren className="w-5 h-5 text-rose-600" />
            Incidents &amp; On-call
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track production incidents, severity triage, and current on-call
            rotation.
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>
            Primary on-call: <strong className="font-mono">@{project.githubUsername}</strong>
          </span>
        </div>
      </div>

      {/* Create Incident */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onAddIncident({
            title: title.trim(),
            severity,
            status: 'open',
            assignee: project.githubUsername,
            service,
          });
          setTitle('');
        }}
        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-6">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Incident summary
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Describe alert or customer-facing impact..."
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Service
          </label>
          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
          >
            {(project.jiraComponents ?? DEFAULT_JIRA_COMPONENTS).map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Severity
          </label>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md uppercase"
          >
            <option value="sev-1">SEV-1</option>
            <option value="sev-2">SEV-2</option>
            <option value="sev-3">SEV-3</option>
          </select>
        </div>
        <button
          type="submit"
          className="md:col-span-1 px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
        >
          Log
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="px-4 py-3">Key</th>
              <th className="px-4 py-3">Incident</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Responder</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {incidents.map((inc) => (
              <tr key={inc.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono font-semibold text-slate-600">
                  {inc.key}
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">
                  <span className="inline-flex items-center gap-1.5">
                    {inc.status !== 'resolved' && (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    )}
                    {inc.title}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded uppercase text-[10.5px] font-bold ${
                      inc.severity === 'sev-1'
                        ? 'bg-rose-100 text-rose-800'
                        : inc.severity === 'sev-2'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {inc.severity}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{inc.service}</td>
                <td className="px-4 py-3 font-mono text-slate-600">
                  @{inc.assignee}
                </td>
                <td className="px-4 py-3">
                  <select
                    value={inc.status}
                    onChange={(e) =>
                      onUpdateIncidentStatus(
                        inc.id,
                        e.target.value as IncidentStatus
                      )
                    }
                    className="px-2 py-1 text-xs bg-white border border-slate-200 rounded capitalize"
                  >
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="mitigated">Mitigated</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDeleteIncident(inc.id)}
                    aria-label="Delete incident"
                    className="p-1 text-slate-300 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
