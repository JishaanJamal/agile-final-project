import React, { useEffect, useState } from 'react';
import { Clock, Flag, MessageSquare, Plus, Send, Trash2, X } from 'lucide-react';
import {
  getProjectLabels,
  DEFAULT_EPICS,
  DEFAULT_VERSIONS,
  FIBONACCI_ESTIMATES,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ColumnId,
  GherkinCriterion,
  IssueComment,
  IssueType,
  ProjectState,
  StoryLabel,
  StoryPriority,
  UserStory,
} from '../types/agile';
import {
  ISSUE_TYPE_LABELS,
  IssueTypeIcon,
  PRIORITY_LABELS,
  getIssueKey,
} from './IssueMetaIcons';

interface StoryDrawerProps {
  story: UserStory | null;
  project: ProjectState;
  onClose: () => void;
  onSave: (updated: UserStory) => void;
  onDelete: (storyId: string) => void;
}

export const StoryDrawer: React.FC<StoryDrawerProps> = ({
  story,
  project,
  onClose,
  onSave,
  onDelete,
}) => {
  const [draft, setDraft] = useState<UserStory | null>(story);
  const [commentDraft, setCommentDraft] = useState('');

  useEffect(() => {
    setDraft(
      story
        ? {
            ...story,
            acceptanceCriteria: [...story.acceptanceCriteria],
            comments: story.comments ? [...story.comments] : [],
          }
        : null
    );
    setCommentDraft('');
  }, [story]);

  if (!draft) return null;

  const handleAddComment = () => {
    const trimmed = commentDraft.trim();
    if (!trimmed) return;
    const newComment: IssueComment = {
      id: `cmt-${Date.now()}`,
      author: project.githubUsername,
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setDraft((prev) =>
      prev ? { ...prev, comments: [...(prev.comments ?? []), newComment] } : prev
    );
    setCommentDraft('');
  };

  const handleDeleteComment = (commentId: string) => {
    setDraft((prev) =>
      prev
        ? { ...prev, comments: (prev.comments ?? []).filter((c) => c.id !== commentId) }
        : prev
    );
  };

  const toggleLabel = (label: StoryLabel) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.labels.includes(label);
      return {
        ...prev,
        labels: exists
          ? prev.labels.filter((l) => l !== label)
          : [...prev.labels, label],
      };
    });
  };

  const updateCriterion = (
    idx: number,
    field: keyof GherkinCriterion,
    value: string
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = prev.acceptanceCriteria.map((c, i) =>
        i === idx ? { ...c, [field]: value } : c
      );
      return { ...prev, acceptanceCriteria: next };
    });
  };

  const addCriterion = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        acceptanceCriteria: [
          ...prev.acceptanceCriteria,
          { given: '', when: '', then: '' },
        ],
      };
    });
  };

  const removeCriterion = (idx: number) => {
    setDraft((prev) => {
      if (!prev || prev.acceptanceCriteria.length <= 1) return prev;
      return {
        ...prev,
        acceptanceCriteria: prev.acceptanceCriteria.filter((_, i) => i !== idx),
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const finalized: UserStory = {
      ...draft,
      title: draft.title.trim(),
      completedDay:
        draft.column === 'done'
          ? draft.completedDay ?? project.sprint.currentDay
          : undefined,
    };
    onSave(finalized);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit Story #${draft.number}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <IssueTypeIcon type={draft.issueType} className="w-4 h-4" />
            <span className="font-mono text-sm font-semibold text-slate-500">
              {getIssueKey(project.repoName, draft.number)}
            </span>
            <h2 className="text-base font-semibold text-slate-900">
              Issue Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Story Title
            </label>
            <input
              type="text"
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {/* Board Column, Estimate, Sprint, Assignee */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Kanban Column
              </label>
              <select
                value={draft.column}
                onChange={(e) => {
                  const nextCol = e.target.value as ColumnId;
                  setDraft({
                    ...draft,
                    column: nextCol,
                    completedDay:
                      nextCol === 'done'
                        ? draft.completedDay ?? project.sprint.currentDay
                        : undefined,
                  });
                }}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {KANBAN_COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Story Point Estimate
              </label>
              <select
                value={draft.estimate ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    estimate: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="">Unestimated</option>
                {FIBONACCI_ESTIMATES.map((pts) => (
                  <option key={pts} value={pts}>
                    {pts} pts
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Sprint / Milestone
              </label>
              <select
                value={draft.sprint ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    sprint: e.target.value || null,
                  })
                }
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="">No Sprint Assigned</option>
                <option value={project.sprint.title}>
                  {project.sprint.title}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Assignee
              </label>
              <select
                value={draft.assignee ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    assignee: e.target.value || null,
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="">Unassigned</option>
                <option value={project.githubUsername}>
                  @{project.githubUsername} ({project.displayName})
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Issue Type
              </label>
              <select
                value={draft.issueType ?? 'story'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    issueType: e.target.value as IssueType,
                  })
                }
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => (
                  <option key={t} value={t}>
                    {ISSUE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Priority
              </label>
              <select
                value={draft.priority ?? 'medium'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    priority: e.target.value as StoryPriority,
                  })
                }
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {(Object.keys(PRIORITY_LABELS) as StoryPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Epic
              </label>
              <select
                value={draft.epicId ?? ''}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    epicId: e.target.value || undefined,
                  })
                }
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="">No Epic</option>
                {(project.epics ?? DEFAULT_EPICS).map((ep) => (
                  <option key={ep.id} value={ep.id}>
                    {ep.title} ({ep.key})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Version
                </label>
                <select
                  value={draft.version ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      version: e.target.value || undefined,
                    })
                  }
                  className="w-full px-2.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  <option value="">None</option>
                  {(project.versions ?? DEFAULT_VERSIONS).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Branches / PRs
                </label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={draft.linkedBranches ?? 0}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      linkedBranches: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-2.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Subtasks
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={draft.subtaskCount ?? 0}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    subtaskCount: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="flex items-end">
              <label
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md border cursor-pointer transition-colors ${
                  draft.flagged
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(draft.flagged)}
                  onChange={(e) =>
                    setDraft({ ...draft, flagged: e.target.checked })
                  }
                  className="accent-rose-600"
                />
                <Flag
                  className={`w-3.5 h-3.5 shrink-0 ${
                    draft.flagged
                      ? 'text-rose-600 fill-rose-600'
                      : 'text-slate-400'
                  }`}
                />
                <span className="text-xs font-medium">Flagged / Blocked</span>
              </label>
            </div>

            <div className="col-span-2">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Time Logged (hours)
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={draft.timeLoggedHours ?? 0}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    timeLoggedHours: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-40 px-3 py-1.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {draft.column === 'done' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Completed on Sprint Day (updates Burndown Chart)
              </label>
              <select
                value={draft.completedDay ?? project.sprint.currentDay}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    completedDay: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {Array.from(
                  { length: project.sprint.currentDay },
                  (_, idx) => idx + 1
                ).map((day) => (
                  <option key={day} value={day}>
                    Day {day}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Labels */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">
              Labels
            </span>
            <div className="flex flex-wrap gap-2">
              {getProjectLabels(project).map((lbl) => {
                const selected = draft.labels.includes(lbl.id);
                return (
                  <button
                    key={lbl.id}
                    type="button"
                    onClick={() => toggleLabel(lbl.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      selected
                        ? 'text-white'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: lbl.swatch,
                            borderColor: lbl.swatch,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-[2px]"
                      style={{
                        backgroundColor: selected ? '#FFFFFF' : lbl.swatch,
                      }}
                    />
                    {lbl.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Standard User Story Format */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">
              User Story Narrative
            </h3>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  As a [role]
                </label>
                <input
                  type="text"
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  placeholder="service user"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  I need [function]
                </label>
                <input
                  type="text"
                  value={draft.need}
                  onChange={(e) => setDraft({ ...draft, need: e.target.value })}
                  placeholder="the ability to..."
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  So that [benefit]
                </label>
                <input
                  type="text"
                  value={draft.benefit}
                  onChange={(e) =>
                    setDraft({ ...draft, benefit: e.target.value })
                  }
                  placeholder="I can achieve..."
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Gherkin Acceptance Criteria */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                Acceptance Criteria (Gherkin)
              </h3>
              <button
                type="button"
                onClick={addCriterion}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Scenario
              </button>
            </div>
            <div className="space-y-4">
              {draft.acceptanceCriteria.map((ac, idx) => (
                <div
                  key={idx}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-500">
                      Scenario {idx + 1}
                    </span>
                    {draft.acceptanceCriteria.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCriterion(idx)}
                        className="text-xs text-slate-500 hover:text-red-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-700 w-12 shrink-0">
                        Given
                      </span>
                      <input
                        type="text"
                        value={ac.given}
                        onChange={(e) =>
                          updateCriterion(idx, 'given', e.target.value)
                        }
                        placeholder="some initial context"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-700 w-12 shrink-0">
                        When
                      </span>
                      <input
                        type="text"
                        value={ac.when}
                        onChange={(e) =>
                          updateCriterion(idx, 'when', e.target.value)
                        }
                        placeholder="certain action is taken"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-blue-700 w-12 shrink-0">
                        Then
                      </span>
                      <input
                        type="text"
                        value={ac.then}
                        onChange={(e) =>
                          updateCriterion(idx, 'then', e.target.value)
                        }
                        placeholder="the expected outcome is observed"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {/* Jira Comments Thread */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
              Comments ({draft.comments?.length ?? 0})
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddComment();
                  }
                }}
                placeholder="Add a comment..."
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleAddComment}
                disabled={!commentDraft.trim()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-40"
              >
                <Send className="w-3 h-3" />
                Post
              </button>
            </div>
            {(draft.comments ?? []).length > 0 && (
              <div className="space-y-2">
                {(draft.comments ?? []).map((c) => (
                  <div
                    key={c.id}
                    className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">
                        @{c.author}
                      </span>
                      <div className="flex items-center gap-2">
                        <span>
                          {new Date(c.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(c.id)}
                          className="text-slate-400 hover:text-rose-600"
                          title="Delete comment"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-800 leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => {
              onDelete(draft.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Story
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
            >
              Save Changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
