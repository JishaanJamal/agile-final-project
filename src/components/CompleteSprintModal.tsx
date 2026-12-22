import React, { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { ProjectState } from '../types/agile';

interface CompleteSprintModalProps {
  open: boolean;
  project: ProjectState;
  onClose: () => void;
  onConfirmComplete: (options: {
    logToVelocity: boolean;
    moveIncompleteToBacklog: boolean;
    nextSprintTitle: string;
  }) => void;
}

export const CompleteSprintModal: React.FC<CompleteSprintModalProps> = ({
  open,
  project,
  onClose,
  onConfirmComplete,
}) => {
  const [logToVelocity, setLogToVelocity] = useState(true);
  const [moveIncompleteToBacklog, setMoveIncompleteToBacklog] = useState(true);
  const [nextSprintTitle, setNextSprintTitle] = useState(
    'Sprint 2: Persistence & CI Pipeline'
  );

  if (!open) return null;

  const sprintStories = project.stories.filter(
    (s) => s.sprint === project.sprint.title
  );
  const completed = sprintStories.filter((s) => s.column === 'done');
  const incomplete = sprintStories.filter((s) => s.column !== 'done');
  const completedPts = completed.reduce((acc, s) => acc + (s.estimate ?? 0), 0);
  const incompletePts = incomplete.reduce(
    (acc, s) => acc + (s.estimate ?? 0),
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmComplete({
      logToVelocity,
      moveIncompleteToBacklog,
      nextSprintTitle: nextSprintTitle.trim() || 'Sprint 2',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-label="Complete Sprint"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Complete {project.sprint.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-700">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200">
              <p className="text-emerald-800 font-medium">Completed issues</p>
              <p className="mt-1 font-mono text-lg font-semibold text-emerald-900 tabular-nums">
                {completed.length}{' '}
                <span className="text-xs font-normal">({completedPts} pts)</span>
              </p>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <p className="text-slate-600 font-medium">Open issues</p>
              <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {incomplete.length}{' '}
                <span className="text-xs font-normal">
                  ({incompletePts} pts)
                </span>
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={logToVelocity}
              onChange={(e) => setLogToVelocity(e.target.checked)}
              className="mt-0.5 accent-blue-700"
            />
            <span>
              <strong className="text-slate-900">
                Record in Velocity History
              </strong>
              <span className="block text-[11px] text-slate-500">
                Logs {completedPts} completed of {completedPts + incompletePts}{' '}
                committed points into the Team Velocity comparison chart.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={moveIncompleteToBacklog}
              onChange={(e) => setMoveIncompleteToBacklog(e.target.checked)}
              className="mt-0.5 accent-blue-700"
            />
            <span>
              <strong className="text-slate-900">
                Move open issues to Product Backlog
              </strong>
              <span className="block text-[11px] text-slate-500">
                Keep open issues in the next sprint if unchecked.
              </span>
            </span>
          </label>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">
              Next Sprint Title
            </label>
            <input
              type="text"
              value={nextSprintTitle}
              onChange={(e) => setNextSprintTitle(e.target.value)}
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            Complete Sprint
          </button>
        </div>
      </form>
    </div>
  );
};
