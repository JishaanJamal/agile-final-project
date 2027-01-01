import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Package,
  XCircle,
} from 'lucide-react';
import {
  ExportFormat,
  ProjectState,
  TaskAuditResult,
  TaskLens,
  WorkspaceView,
} from '../types/agile';
import { sanitizeExternalUrl } from '../utils/security';

interface SubmissionAuditViewProps {
  project: ProjectState;
  tasks: TaskAuditResult[];
  earnedPoints: number;
  totalPoints: number;
  passedTasks: number;
  onInspectTask: (view: WorkspaceView, lens?: TaskLens) => void;
  onExportTaskScreenshot: (
    taskNumber: number,
    baseName: string,
    lens: TaskLens | undefined,
    format: ExportFormat
  ) => void;
  onExportAllScreenshots: (format: ExportFormat) => void;
}

export const SubmissionAuditView: React.FC<SubmissionAuditViewProps> = ({
  project,
  tasks,
  earnedPoints,
  totalPoints,
  passedTasks,
  onInspectTask,
  onExportTaskScreenshot,
  onExportAllScreenshots,
}) => {
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [copiedTask3Url, setCopiedTask3Url] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const exportedCount = Object.keys(project.exportedProofs).length;

  const directUserStoryUrl = (() => {
    const raw = project.submittedRepoUrl.trim();
    if (/\/blob\/[^/]+\/\.github\/ISSUE_TEMPLATE\/user-story\.md$/i.test(raw)) {
      return sanitizeExternalUrl(raw);
    }
    const m = raw.match(
      /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/(?:blob|tree)\/([^/]+))?(?:\/.*)?$/i
    );
    if (m) {
      return sanitizeExternalUrl(
        `https://github.com/${encodeURIComponent(m[1])}/${encodeURIComponent(m[2])}/blob/${encodeURIComponent(m[3] || 'main')}/.github/ISSUE_TEMPLATE/user-story.md`
      );
    }
    return sanitizeExternalUrl(
      `https://github.com/${encodeURIComponent(project.githubUsername)}/${encodeURIComponent(project.repoName)}/blob/main/.github/ISSUE_TEMPLATE/user-story.md`
    );
  })();

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(directUserStoryUrl);
      setCopiedTask3Url(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedTask3Url(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Final Assignment Submission Audit
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Live verification against all 9 grading tasks ({totalPoints}{' '}
              points total). Export each required screenshot with its exact
              grading filename.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-md"
              role="group"
              aria-label="Export file format"
            >
              <button
                type="button"
                onClick={() => setExportFormat('png')}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                  exportFormat === 'png'
                    ? 'bg-white text-slate-900 shadow-xs font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                .png
              </button>
              <button
                type="button"
                onClick={() => setExportFormat('jpeg')}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
                  exportFormat === 'jpeg'
                    ? 'bg-white text-slate-900 shadow-xs font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                .jpeg
              </button>
            </div>
            <button
              type="button"
              onClick={() => onExportAllScreenshots(exportFormat)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Package className="w-3.5 h-3.5" />
              Export All 8 Screenshots (.{exportFormat})
            </button>
          </div>
        </div>

        {/* Summary Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-4">
            <p className="text-xs text-slate-500">Rubric Checks Passing</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {earnedPoints} / {totalPoints}{' '}
              <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Tasks Ready</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {passedTasks} / {tasks.length}{' '}
              <span className="text-xs font-normal text-slate-500">tasks</span>
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Screenshots Exported</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {exportedCount} / 8{' '}
              <span className="text-xs font-normal text-slate-500">files</span>
            </p>
          </div>
        </div>

        {/* 9-Task Grading Table */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 w-20">Task</th>
                  <th className="py-3 px-4">Requirement & Live Check</th>
                  <th className="py-3 px-4 w-56">Required Deliverable</th>
                  <th className="py-3 px-4 text-right w-24">Points</th>
                  <th className="py-3 px-4 w-32">Status</th>
                  <th className="py-3 px-4 text-right w-52">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-sm">
                {tasks.map((task) => {
                  const exported = project.exportedProofs[task.taskNumber];
                  const filename = task.screenshotBaseName
                    ? `${task.screenshotBaseName}.${exportFormat}`
                    : 'GitHub Repository URL';

                  return (
                    <tr
                      key={task.taskNumber}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-top font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        Task {task.taskNumber}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <p className="text-xs font-semibold text-slate-900">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                          {task.summary}
                        </p>
                        {task.subChecks.length > 1 && (
                          <div className="mt-2 space-y-1">
                            {task.subChecks.map((sc) => (
                              <div
                                key={sc.id}
                                className="flex items-center gap-1.5 text-[11px] text-slate-600"
                              >
                                {sc.passed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                ) : (
                                  <XCircle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                                )}
                                <span>{sc.label}</span>
                                <span className="font-mono text-slate-400">
                                  ({sc.passed ? sc.points : 0}/{sc.points} pt)
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        {task.deliveryType === 'url' ? (
                          <a
                            href={sanitizeExternalUrl(directUserStoryUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[11px] text-blue-700 hover:underline break-all"
                          >
                            {directUserStoryUrl}
                          </a>
                        ) : (
                          <span className="font-mono text-xs text-slate-800 break-all">
                            {filename}
                          </span>
                        )}
                        {exported && (
                          <p className="mt-1 text-[11px] text-emerald-700 font-medium">
                            Exported {exported.filename}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                        {task.pointsEarned} / {task.pointsPossible}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        {task.passed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                            Action Needed
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onInspectTask(task.targetView, task.lens)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                          >
                            Inspect
                            <ArrowRight className="w-3 h-3" />
                          </button>

                          {task.deliveryType === 'screenshot' &&
                          task.screenshotBaseName ? (
                            <button
                              type="button"
                              onClick={() =>
                                onExportTaskScreenshot(
                                  task.taskNumber,
                                  task.screenshotBaseName!,
                                  task.lens,
                                  exportFormat
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              Save
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleCopyUrl}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                            >
                              {copiedTask3Url ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copy File URL
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
