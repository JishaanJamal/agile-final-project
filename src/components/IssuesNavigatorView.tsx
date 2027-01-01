import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Flag,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  DEFAULT_EPICS,
  DEFAULT_VERSIONS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ColumnId,
  IssueType,
  ProjectState,
  StoryPriority,
  UserStory,
} from '../types/agile';
import {
  EPIC_COLOR_STYLES,
  ISSUE_TYPE_LABELS,
  IssueTypeIcon,
  PRIORITY_LABELS,
  PriorityIcon,
  getIssueKey,
} from './IssueMetaIcons';
import { neutralizeCsvCell, sanitizeFilename } from '../utils/security';

interface IssuesNavigatorViewProps {
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
  onCreateStory: (defaultColumn?: ColumnId) => void;
  onMoveStory: (storyId: string, targetColumn: ColumnId) => void;
  onNotify: (msg: string) => void;
}

type SortField =
  | 'number'
  | 'title'
  | 'issueType'
  | 'column'
  | 'priority'
  | 'estimate'
  | 'version';

const PRIORITY_RANK: Record<StoryPriority, number> = {
  highest: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const COLUMN_RANK: Record<ColumnId, number> = {
  'product-backlog': 1,
  'sprint-backlog': 2,
  'in-progress': 3,
  'review-qa': 4,
  done: 5,
};

export const IssuesNavigatorView: React.FC<IssuesNavigatorViewProps> = ({
  project,
  onSelectStory,
  onCreateStory,
  onMoveStory,
  onNotify,
}) => {
  const [jqlQuery, setJqlQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<IssueType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ColumnId | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<StoryPriority | 'all'>('all');
  const [epicFilter, setEpicFilter] = useState<string>('all');
  const [versionFilter, setVersionFilter] = useState<string>('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const [sortField, setSortField] = useState<SortField>('number');
  const [sortAsc, setSortAsc] = useState(true);

  const epics = project.epics ?? DEFAULT_EPICS;
  const versions = project.versions ?? DEFAULT_VERSIONS;

  const filteredIssues = useMemo(() => {
    const tokens = jqlQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return project.stories
      .filter((story) => {
        if (typeFilter !== 'all' && (story.issueType ?? 'story') !== typeFilter) {
          return false;
        }
        if (statusFilter !== 'all' && story.column !== statusFilter) return false;
        if (priorityFilter !== 'all' && (story.priority ?? 'medium') !== priorityFilter) {
          return false;
        }
        if (epicFilter !== 'all' && (story.epicId ?? 'none') !== epicFilter) {
          return false;
        }
        if (versionFilter !== 'all' && (story.version ?? 'none') !== versionFilter) {
          return false;
        }
        if (flaggedOnly && !story.flagged) return false;

        if (tokens.length === 0) return true;
        const epic = epics.find((e) => e.id === story.epicId);
        const key = getIssueKey(project.repoName, story.number).toLowerCase();

        return tokens.every((tok) => {
          if (tok.startsWith('status:')) {
            return story.column.includes(tok.slice(7));
          }
          if (tok.startsWith('type:')) {
            return (story.issueType ?? 'story').includes(tok.slice(5));
          }
          if (tok.startsWith('priority:')) {
            return (story.priority ?? 'medium').includes(tok.slice(9));
          }
          if (tok.startsWith('epic:')) {
            return (epic?.key.toLowerCase() ?? 'none').includes(tok.slice(5));
          }
          if (tok.startsWith('assignee:')) {
            const target = tok.slice(9).replace(/^@/, '');
            return (story.assignee ?? '').toLowerCase().includes(target);
          }
          if (tok === 'flagged:true') {
            return Boolean(story.flagged);
          }
          return (
            key.includes(tok) ||
            `#${story.number}`.includes(tok) ||
            story.title.toLowerCase().includes(tok) ||
            story.labels.some((l) => l.toLowerCase().includes(tok)) ||
            (story.version ?? '').toLowerCase().includes(tok)
          );
        });
      })
      .sort((a, b) => {
        let diff = 0;
        switch (sortField) {
          case 'number':
            diff = a.number - b.number;
            break;
          case 'title':
            diff = a.title.localeCompare(b.title);
            break;
          case 'issueType':
            diff = (a.issueType ?? 'story').localeCompare(b.issueType ?? 'story');
            break;
          case 'column':
            diff = COLUMN_RANK[a.column] - COLUMN_RANK[b.column];
            break;
          case 'priority':
            diff =
              PRIORITY_RANK[a.priority ?? 'medium'] -
              PRIORITY_RANK[b.priority ?? 'medium'];
            break;
          case 'estimate':
            diff = (a.estimate ?? 0) - (b.estimate ?? 0);
            break;
          case 'version':
            diff = (a.version ?? '').localeCompare(b.version ?? '');
            break;
        }
        return sortAsc ? diff : -diff;
      });
  }, [
    project.stories,
    project.repoName,
    epics,
    jqlQuery,
    typeFilter,
    statusFilter,
    priorityFilter,
    epicFilter,
    versionFilter,
    flaggedOnly,
    sortField,
    sortAsc,
  ]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(field === 'number' || field === 'title');
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Key',
      'Summary',
      'Type',
      'Status',
      'Priority',
      'Epic',
      'Points',
      'Time Logged (h)',
      'Assignee',
      'Version',
      'Flagged',
    ];
    const rows = filteredIssues.map((s) => {
      const ep = epics.find((e) => e.id === s.epicId);
      const col = KANBAN_COLUMNS.find((c) => c.id === s.column)?.title ?? s.column;
      return [
        getIssueKey(project.repoName, s.number),
        s.title,
        ISSUE_TYPE_LABELS[s.issueType ?? 'story'],
        col,
        PRIORITY_LABELS[s.priority ?? 'medium'],
        ep ? `${ep.key} - ${ep.title}` : '',
        s.estimate ?? '',
        s.timeLoggedHours ?? 0,
        s.assignee ?? 'Unassigned',
        s.version ?? '',
        s.flagged ? 'Yes' : 'No',
      ]
        .map(neutralizeCsvCell)
        .join(',');
    });
    const csv = [header.map(neutralizeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(project.repoName, 'project')}-issues.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredIssues.length} issues to CSV`);
  };

  const clearAll = () => {
    setJqlQuery('');
    setTypeFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setEpicFilter('all');
    setVersionFilter('all');
    setFlaggedOnly(false);
  };

  const hasFilters =
    Boolean(jqlQuery.trim()) ||
    typeFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    epicFilter !== 'all' ||
    versionFilter !== 'all' ||
    flaggedOnly;

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60">
      <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Issues
            </h1>
            <p className="text-xs text-slate-500 tabular-nums">
              {filteredIssues.length} of {project.stories.length} issues matching
              filters · Supports JQL tokens like{' '}
              <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                status:done
              </code>{' '}
              <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                type:story
              </code>{' '}
              <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                priority:high
              </code>{' '}
              <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">
                flagged:true
              </code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => onCreateStory('product-backlog')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Create issue
            </button>
          </div>
        </div>

        {/* Filter & JQL Bar */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={jqlQuery}
              onChange={(e) => setJqlQuery(e.target.value)}
              placeholder="Search issues or JQL (e.g. status:in-progress priority:high)..."
              className="w-full pl-8 pr-7 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
            />
            {jqlQuery && (
              <button
                type="button"
                onClick={() => setJqlQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as IssueType | 'all')}
            className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Types</option>
            {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => (
              <option key={t} value={t}>
                {ISSUE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ColumnId | 'all')}
            className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Statuses</option>
            {KANBAN_COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as StoryPriority | 'all')
            }
            className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Priorities</option>
            {(Object.keys(PRIORITY_LABELS) as StoryPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            value={epicFilter}
            onChange={(e) => setEpicFilter(e.target.value)}
            className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Epics</option>
            {epics.map((ep) => (
              <option key={ep.id} value={ep.id}>
                {ep.title} ({ep.key})
              </option>
            ))}
            <option value="none">No Epic</option>
          </select>

          <select
            value={versionFilter}
            onChange={(e) => setVersionFilter(e.target.value)}
            className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Versions</option>
            {versions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setFlaggedOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
              flaggedOnly
                ? 'bg-rose-50 text-rose-700 border-rose-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Flag className="w-3 h-3" />
            Flagged
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-medium text-blue-700 hover:underline px-1"
            >
              Reset
            </button>
          )}
        </div>

        {/* Sortable Table */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  {(
                    [
                      ['number', 'Key'],
                      ['title', 'Summary'],
                      ['issueType', 'Type'],
                      ['column', 'Status'],
                      ['priority', 'Priority'],
                      ['estimate', 'Pts'],
                      ['version', 'Version'],
                    ] as [SortField, string][]
                  ).map(([field, label]) => (
                    <th key={field} className="px-3.5 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort(field)}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        {label}
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                  ))}
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Epic</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Assignee</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Comments</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIssues.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-4 py-12 text-center text-slate-400"
                    >
                      No issues match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredIssues.map((story) => {
                    const ep = epics.find((e) => e.id === story.epicId);
                    const epStyle = ep ? EPIC_COLOR_STYLES[ep.color] : null;
                    return (
                      <tr
                        key={story.id}
                        onClick={() => onSelectStory(story)}
                        className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                      >
                        <td className="px-3.5 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {story.flagged && (
                              <Flag className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                            )}
                            {getIssueKey(project.repoName, story.number)}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 max-w-xs truncate">
                          {story.title}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            <IssueTypeIcon type={story.issueType} className="w-3.5 h-3.5" />
                            {ISSUE_TYPE_LABELS[story.issueType ?? 'story']}
                          </span>
                        </td>
                        <td
                          className="px-3.5 py-2.5 whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={story.column}
                            onChange={(e) =>
                              onMoveStory(story.id, e.target.value as ColumnId)
                            }
                            aria-label={`Status for story #${story.number}`}
                            className="px-2 py-1 text-[11px] font-medium bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-600"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.title}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-slate-700">
                            <PriorityIcon priority={story.priority} className="w-3.5 h-3.5" />
                            {PRIORITY_LABELS[story.priority ?? 'medium']}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {story.estimate ?? '—'}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                          {story.version ?? '—'}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          {ep && epStyle ? (
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded-[3px] border ${epStyle.solid}`}
                            >
                              {ep.key}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                          {story.assignee ? `@${story.assignee}` : 'Unassigned'}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {story.comments?.length ?? 0}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
