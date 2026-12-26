import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FileDown,
  FileSpreadsheet,
  Lock,
  Printer,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL, ADMIN_NAME } from '../data/markdownDocs';
import { ProjectState } from '../types/agile';
import { getLastBackupInfo } from '../utils/projectExport';
import {
  appendAuditEvent,
  isAdminSessionActive,
  lockAdminSession,
  sanitizeImageUrl,
  unlockAdminSession,
  validateImageUpload,
} from '../utils/security';

async function resizeImageToDataUrl(file: File): Promise<string> {
  validateImageUpload(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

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
  onUpdateAvatarUrl?: (url: string) => void;
  onExportJson?: () => void;
  onImportJson?: () => void;
  onExportCsv?: () => void;
  onImportCsv?: () => void;
  onPrintReport?: () => void;
  onDownloadExecutivePdf?: () => void;
}

export const WorkspaceSettingsModal: React.FC<WorkspaceSettingsModalProps> = ({
  isOpen,
  project,
  onClose,
  onSave,
  onResetDefault,
  onUpdateAvatarUrl,
  onExportJson,
  onImportJson,
  onExportCsv,
  onImportCsv,
  onPrintReport,
  onDownloadExecutivePdf,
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
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(isAdminSessionActive);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAvatarError(false);
  }, [project.avatarUrl]);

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
      setAvatarError(false);
      setAdminError(null);
      setAdminUnlocked(isAdminSessionActive());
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
          {/* Admin-Only Profile Photo */}
          {onUpdateAvatarUrl && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-slate-300 bg-slate-800 text-white flex items-center justify-center text-sm font-bold shrink-0">
                    {!avatarError && project.avatarUrl ? (
                      <img
                        src={project.avatarUrl}
                        alt={project.displayName}
                        onError={() => setAvatarError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>
                        {project.displayName
                          .split(/\s+/)
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-blue-700" />
                      Admin Profile Photo
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      Only {ADMIN_NAME} ({ADMIN_EMAIL}) can update this picture.
                    </div>
                  </div>
                </div>

                {adminUnlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminUnlocked(false);
                      setAdminEmailInput('');
                      lockAdminSession('Admin locked session from Workspace Settings');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 shrink-0"
                  >
                    <Lock className="w-3 h-3" />
                    Lock
                  </button>
                )}
              </div>

              {adminUnlocked ? (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = sanitizeImageUrl(
                          await resizeImageToDataUrl(file)
                        );
                        if (!dataUrl) {
                          throw new Error('Processed image failed safety validation.');
                        }
                        setAvatarError(false);
                        setAdminError(null);
                        onUpdateAvatarUrl(dataUrl);
                        appendAuditEvent({
                          category: 'settings',
                          action: 'admin_avatar_updated',
                          actor: ADMIN_EMAIL,
                          detail: 'Admin updated workspace profile photo (raster 256×256).',
                        });
                      } catch (err) {
                        setAdminError(
                          err instanceof Error
                            ? err.message
                            : 'Failed to process image.'
                        );
                      } finally {
                        if (photoInputRef.current)
                          photoInputRef.current.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload My Photo
                  </button>
                  {project.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarError(false);
                        onUpdateAvatarUrl('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                  <span className="text-[10.5px] text-slate-500">
                    Auto-cropped to 256×256 &amp; shown in header, boards &amp; exports.
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
                  <input
                    type="email"
                    value={adminEmailInput}
                    onChange={(e) => setAdminEmailInput(e.target.value)}
                    placeholder="Verify admin email to unlock"
                    aria-label="Verify admin email to change photo"
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const res = unlockAdminSession(adminEmailInput);
                      if (res.ok) {
                        setAdminUnlocked(true);
                        setAdminError(null);
                      } else {
                        setAdminError(
                          `Access denied. Only ${ADMIN_NAME} (${ADMIN_EMAIL}) can update the profile photo.`
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Unlock className="w-3 h-3" />
                    Unlock
                  </button>
                </div>
              )}
              {adminError && (
                <div className="text-[11px] font-medium text-rose-600">
                  {adminError}
                </div>
              )}
              <div className="text-[10.5px] text-slate-400">
                Note: Firebase Auth was declined, so this uses a browser-local admin lock.
              </div>
            </div>
          )}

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

          {(onExportJson || onImportJson || onExportCsv || onImportCsv || onPrintReport || onDownloadExecutivePdf) && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900">
                  Data Backup, Import &amp; Reports
                </div>
                {(() => {
                  const info = getLastBackupInfo();
                  return (
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        info.isOverdue
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {info.daysAgo === null
                        ? 'Backup recommended (never exported)'
                        : info.daysAgo === 0
                          ? 'Backed up today'
                          : info.isOverdue
                            ? `Backup overdue (${info.daysAgo}d ago)`
                            : `Last backup ${info.daysAgo}d ago`}
                    </span>
                  );
                })()}
              </div>
              {onDownloadExecutivePdf && (
                <button
                  type="button"
                  onClick={onDownloadExecutivePdf}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5 text-blue-700" />
                  Download Executive Summary PDF (Goals, Burndown &amp; Risks)
                </button>
              )}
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
                {onImportCsv && (
                  <button
                    type="button"
                    onClick={onImportCsv}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    Import Issues CSV
                  </button>
                )}
                {onPrintReport && (
                  <button
                    type="button"
                    onClick={onPrintReport}
                    className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
