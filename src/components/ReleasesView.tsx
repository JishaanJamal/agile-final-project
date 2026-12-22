import React, { useState } from 'react';
import {
  CheckCircle2,
  Package,
  Plus,
  Rocket,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_RELEASE_VERSIONS } from '../data/defaultProject';
import {
  ProjectState,
  ReleaseStatus,
  ReleaseVersion,
  UserStory,
} from '../types/agile';
import { IssueTypeIcon, getIssueKey } from './IssueMetaIcons';

interface ReleasesViewProps {
  project: ProjectState;
  onAddRelease: (release: Omit<ReleaseVersion, 'id'>) => void;
  onUpdateRelease: (
    releaseId: string,
    updates: Partial<Omit<ReleaseVersion, 'id'>>
  ) => void;
  onDeleteRelease: (releaseId: string) => void;
  onSelectStory: (story: UserStory) => void;
}

const STATUS_BADGE: Record<ReleaseStatus, string> = {
  unreleased: 'bg-blue-50 text-blue-800 border-blue-200',
  released: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const ReleasesView: React.FC<ReleasesViewProps> = ({
  project,
  onAddRelease,
  onUpdateRelease,
  onDeleteRelease,
  onSelectStory,
}) => {
  const releases = project.releaseVersions ?? DEFAULT_RELEASE_VERSIONS;
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [releaseDate, setReleaseDate] = useState('2027-02-01');
  const [selectedReleaseName, setSelectedReleaseName] = useState<string | null>(
    null
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddRelease({
      name: name.trim(),
      description: description.trim() || 'Planned release milestone.',
      status: 'unreleased',
      releaseDate,
    });
    setName('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Releases
            </h1>
            <p className="text-xs text-slate-500">
              Manage Fix Versions, release dates, and live delivery progress for{' '}
              {project.repoName}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Create version
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Version Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. v2.1"
                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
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
                placeholder="Release highlights..."
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Release Date
                </label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
              >
                Add
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {releases.map((rel) => {
            const linked = project.stories.filter((s) => s.version === rel.name);
            const doneCount = linked.filter((s) => s.column === 'done').length;
            const inProgCount = linked.filter(
              (s) => s.column === 'in-progress' || s.column === 'review-qa'
            ).length;
            const todoCount = linked.length - doneCount - inProgCount;
            const donePct = linked.length > 0 ? Math.round((doneCount / linked.length) * 100) : 0;
            const inProgPct =
              linked.length > 0 ? Math.round((inProgCount / linked.length) * 100) : 0;
            const isExpanded = selectedReleaseName === rel.name;

            return (
              <section
                key={rel.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedReleaseName(isExpanded ? null : rel.name)
                          }
                          className="font-mono text-sm font-bold text-slate-900 hover:text-blue-700"
                        >
                          {rel.name}
                        </button>
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-semibold uppercase border ${STATUS_BADGE[rel.status]}`}
                        >
                          {rel.status}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          Release date: {rel.releaseDate}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {rel.description}
                      </p>

                      {/* Stacked progress bar */}
                      <div className="mt-3 max-w-md space-y-1">
                        <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden flex">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${donePct}%` }}
                          />
                          <div
                            className="h-full bg-blue-600 transition-all"
                            style={{ width: `${inProgPct}%` }}
                          />
                        </div>
                        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-500">
                          <span className="text-emerald-700 font-semibold">
                            {doneCount} Done
                          </span>
                          <span className="text-blue-700 font-semibold">
                            {inProgCount} In Progress
                          </span>
                          <span>{todoCount} To Do</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {rel.status === 'unreleased' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRelease(rel.id, { status: 'released' })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        Release
                      </button>
                    ) : rel.status === 'released' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRelease(rel.id, { status: 'archived' })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Archive
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRelease(rel.id, { status: 'unreleased' })
                        }
                        className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        Restore
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedReleaseName(isExpanded ? null : rel.name)
                      }
                      className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    >
                      {isExpanded ? 'Hide' : `Issues (${linked.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRelease(rel.id)}
                      title="Delete version"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50/70 divide-y divide-slate-100">
                    <div className="px-5 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>Linked issues for {rel.name}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedReleaseName(null)}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {linked.length === 0 ? (
                      <div className="px-5 py-4 text-xs text-slate-400">
                        No issues assigned to {rel.name} yet.
                      </div>
                    ) : (
                      linked.map((story) => (
                        <button
                          key={story.id}
                          type="button"
                          onClick={() => onSelectStory(story)}
                          className="w-full px-5 py-2.5 flex items-center justify-between gap-3 text-left text-xs hover:bg-white transition-colors"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <IssueTypeIcon type={story.issueType} className="w-3.5 h-3.5" />
                            <span className="font-mono text-slate-500 shrink-0">
                              {getIssueKey(project.repoName, story.number)}
                            </span>
                            <span className="font-medium text-slate-900 truncate">
                              {story.title}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 capitalize shrink-0">
                            {story.column.replace('-', ' ')} · {story.estimate ?? 0} pts
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
