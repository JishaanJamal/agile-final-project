import React, { useEffect, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { ProjectState } from '../types/agile';

interface WorkspaceSettingsModalProps {
  isOpen: boolean;
  project: ProjectState;
  onClose: () => void;
  onSave: (updates: {
    displayName: string;
    githubUsername: string;
    repoName: string;
    sprintTitle: string;
    startDate: string;
    endDate: string;
    durationDays: number;
    currentDay: number;
    syncStoriesToNewValues: boolean;
  }) => void;
  onResetDefault: () => void;
  onExportJson?: () => void;
  onImportJson?: () => void;
  onExportCsv?: () => void;
  onPrintReport?: () => void;
}

export const WorkspaceSettingsModal: React.FC<WorkspaceSettingsModalProps> = ({
  isOpen,
  project,
  onClose,
  onSave,
  onResetDefault,
  onExportJson,
  onImportJson,
  onExportCsv,
  onPrintReport,
}) => {
  const [displayName, setDisplayName] = useState(project.displayName);
  const [githubUsername, setGithubUsername] = useState(project.githubUsername);
  const [repoName, setRepoName] = useState(project.repoName);
  const [sprintTitle, setSprintTitle] = useState(project.sprint.title);
  const [startDate, setStartDate] = useState(project.sprint.startDate);
  const [endDate, setEndDate] = useState(project.sprint.endDate);
  const [durationDays, setDurationDays] = useState(project.sprint.durationDays);
  const [currentDay, setCurrentDay] = useState(project.sprint.currentDay);
  const [syncStoriesToNewValues, setSyncStoriesToNewValues] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(project.displayName);
      setGithubUsername(project.githubUsername);
      setRepoName(project.repoName);
      setSprintTitle(project.sprint.title);
      setStartDate(project.sprint.startDate);
      setEndDate(project.sprint.endDate);
      setDurationDays(project.sprint.durationDays);
      setCurrentDay(project.sprint.currentDay);
      setSyncStoriesToNewValues(true);
    }
  }, [isOpen, project]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = githubUsername.trim().replace(/^@/, '') || 'agile-developer';
    const cleanRepo = repoName.trim() || 'agile-final-project';
    const cleanDuration = Math.max(5, Math.min(21, Number(durationDays) || 10));
    const cleanCurrent = Math.max(
      1,
      Math.min(cleanDuration, Number(currentDay) || 7)
    );

    onSave({
      displayName: displayName.trim() || cleanUser,
      githubUsername: cleanUser,
      repoName: cleanRepo,
      sprintTitle: sprintTitle.trim() || 'Sprint 1: Core Counter Service',
      startDate,
      endDate,
      durationDays: cleanDuration,
      currentDay: cleanCurrent,
      syncStoriesToNewValues,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Sprint and Profile Settings"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Sprint & GitHub Profile Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Your GitHub Username
              </label>
              <input
                type="text"
                required
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="your-github-handle"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Jamal Ahmed"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Public Repository Name
            </label>
            <input
              type="text"
              required
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              placeholder="agile-final-project"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Sprint / Milestone Title (Task 5 & Task 8)
              </label>
              <input
                type="text"
                required
                value={sprintTitle}
                onChange={(e) => setSprintTitle(e.target.value)}
                placeholder="Sprint 1: Core Counter Service"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Sprint Length (Days)
                </label>
                <input
                  type="number"
                  min={5}
                  max={21}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Current Sprint Day
                </label>
                <input
                  type="number"
                  min={1}
                  max={durationDays}
                  value={currentDay}
                  onChange={(e) => setCurrentDay(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={syncStoriesToNewValues}
              onChange={(e) => setSyncStoriesToNewValues(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs text-slate-600 leading-relaxed">
              Automatically update existing stories and repository URL to match
              the new username, repository name, and sprint title.
            </span>
          </label>

          {(onExportJson || onImportJson || onExportCsv || onPrintReport) && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="text-xs font-semibold text-slate-900">
                Data Backup &amp; Reports
              </div>
              <div className="grid grid-cols-2 gap-2">
                {onExportJson && (
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-600" />
                    Export JSON Backup
                  </button>
                )}
                {onImportJson && (
                  <button
                    type="button"
                    onClick={onImportJson}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-600" />
                    Restore JSON Backup
                  </button>
                )}
                {onExportCsv && (
                  <button
                    type="button"
                    onClick={onExportCsv}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-teal-600" />
                    Export Stories CSV
                  </button>
                )}
                {onPrintReport && (
                  <button
                    type="button"
                    onClick={onPrintReport}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-700" />
                    Print Full Report
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => {
              onResetDefault();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
            >
              Save Settings
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
