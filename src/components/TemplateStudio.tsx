import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderGit2,
  Globe,
  Loader2,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { DEFAULT_USER_STORY_TEMPLATE } from '../data/defaultProject';
import { ProjectState } from '../types/agile';
import { validateUserStoryTemplate } from '../utils/rubricAudit';
import { sanitizeExternalUrl } from '../utils/security';

interface TemplateStudioProps {
  project: ProjectState;
  onUpdateTemplate: (template: string) => void;
  onUpdateRepoUrl: (url: string) => void;
}

interface LiveGithubAuditState {
  status: 'idle' | 'loading' | 'success' | 'error';
  checkedUrl?: string;
  repoPublic?: boolean;
  fileFound?: boolean;
  hasAsAINeedSoThat?: boolean;
  hasGivenWhenThen?: boolean;
  remoteContentPreview?: string;
  errorMessage?: string;
}

function parseGithubOwnerRepo(url: string): {
  owner: string;
  repo: string;
  branch: string;
} | null {
  const match = url
    .trim()
    .match(
      /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/(?:blob|tree)\/([^/]+))?(?:\/.*)?$/i
    );
  if (!match) return null;
  return {
    owner: match[1],
    repo: match[2],
    branch: match[3] || 'main',
  };
}

export const TemplateStudio: React.FC<TemplateStudioProps> = ({
  project,
  onUpdateTemplate,
  onUpdateRepoUrl,
}) => {
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedGit, setCopiedGit] = useState(false);
  const [liveAudit, setLiveAudit] = useState<LiveGithubAuditState>({
    status: 'idle',
  });

  const validation = validateUserStoryTemplate(
    project.userStoryTemplate,
    project.submittedRepoUrl
  );

  const parsedRepo = useMemo(
    () => parseGithubOwnerRepo(project.submittedRepoUrl),
    [project.submittedRepoUrl]
  );

  const copyTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      copyTimersRef.current.forEach((id) => window.clearTimeout(id));
      copyTimersRef.current = [];
    };
  }, []);

  const canonicalFileUrl = useMemo(() => {
    const owner = encodeURIComponent(parsedRepo?.owner || project.githubUsername);
    const repo = encodeURIComponent(
      parsedRepo?.repo || project.repoName || 'agile-final-project'
    );
    const branch = encodeURIComponent(parsedRepo?.branch || 'main');
    return `https://github.com/${owner}/${repo}/blob/${branch}/.github/ISSUE_TEMPLATE/user-story.md`;
  }, [parsedRepo, project.githubUsername, project.repoName]);

  const githubWebCreateUrl = useMemo(() => {
    const owner = encodeURIComponent(parsedRepo?.owner || project.githubUsername);
    const repo = encodeURIComponent(
      parsedRepo?.repo || project.repoName || 'agile-final-project'
    );
    const branch = encodeURIComponent(parsedRepo?.branch || 'main');
    return `https://github.com/${owner}/${repo}/new/${branch}?filename=.github/ISSUE_TEMPLATE/user-story.md`;
  }, [parsedRepo, project.githubUsername, project.repoName]);

  const isExactRepoName =
    (parsedRepo?.repo || project.repoName).toLowerCase() ===
    'agile-final-project';

  const pointsEarned =
    (validation.hasValidGithubUrl && validation.hasTemplatePath ? 1 : 0) +
    (validation.hasUserStoryFormat ? 2 : 0) +
    (validation.hasGherkinFormat ? 2 : 0);

  const gitCommands = `mkdir -p .github/ISSUE_TEMPLATE
cat << 'EOF' > .github/ISSUE_TEMPLATE/user-story.md
${project.userStoryTemplate.trim()}
EOF
git add .github/ISSUE_TEMPLATE/user-story.md
git commit -m "Add .github/ISSUE_TEMPLATE/user-story.md with Gherkin acceptance criteria"
git push origin main`;

  const copyText = async (
    text: string,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      const timerId = window.setTimeout(() => setter(false), 1800);
      copyTimersRef.current.push(timerId);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([project.userStoryTemplate], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'user-story.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleUseCanonicalUrl = () => {
    onUpdateRepoUrl(canonicalFileUrl);
  };

  const handleVerifyLiveGithub = async () => {
    const parsed = parseGithubOwnerRepo(project.submittedRepoUrl);
    if (!parsed) {
      setLiveAudit({
        status: 'error',
        errorMessage:
          'Enter a valid public GitHub URL (e.g. https://github.com/your-username/agile-final-project/blob/main/.github/ISSUE_TEMPLATE/user-story.md).',
      });
      return;
    }

    setLiveAudit({ status: 'loading', checkedUrl: project.submittedRepoUrl });

    try {
      // 1. Check public repository exists
      const repoRes = await fetch(
        `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`
      );
      if (!repoRes.ok) {
        setLiveAudit({
          status: 'error',
          checkedUrl: project.submittedRepoUrl,
          repoPublic: false,
          fileFound: false,
          errorMessage:
            repoRes.status === 404
              ? `Repository "${parsed.owner}/${parsed.repo}" was not found or is Private. Make sure it is set to Public on GitHub.`
              : `GitHub returned HTTP ${repoRes.status} while checking the repository.`,
        });
        return;
      }

      const repoJson = (await repoRes.json()) as {
        default_branch?: string;
        private?: boolean;
        visibility?: string;
      };
      if (repoJson.private === true) {
        setLiveAudit({
          status: 'error',
          checkedUrl: project.submittedRepoUrl,
          repoPublic: false,
          fileFound: false,
          errorMessage: `Repository "${parsed.owner}/${parsed.repo}" is currently Private. Change its visibility to Public in GitHub Settings before submitting.`,
        });
        return;
      }
      const defaultBranch = repoJson.default_branch || parsed.branch || 'main';

      // 2. Check .github/ISSUE_TEMPLATE/user-story.md exists in the live repo
      const fileRes = await fetch(
        `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/contents/.github/ISSUE_TEMPLATE/user-story.md?ref=${encodeURIComponent(defaultBranch)}`
      );

      if (!fileRes.ok) {
        setLiveAudit({
          status: 'error',
          checkedUrl: project.submittedRepoUrl,
          repoPublic: true,
          fileFound: false,
          errorMessage: `Public repo "${parsed.owner}/${parsed.repo}" was found, but ".github/ISSUE_TEMPLATE/user-story.md" does not exist on branch "${defaultBranch}". Use the "Create File on GitHub" button below to add it.`,
        });
        return;
      }

      const fileJson = (await fileRes.json()) as {
        content?: string;
        html_url?: string;
      };
      const decoded = fileJson.content
        ? atob(fileJson.content.replace(/\n/g, ''))
        : '';

      const hasAsAINeedSoThat =
        /\bas\s+a\b/i.test(decoded) &&
        /\bi\s+need\b/i.test(decoded) &&
        /\bso\s+that\b/i.test(decoded);

      const hasGivenWhenThen =
        /\bgiven\b/i.test(decoded) &&
        /\bwhen\b/i.test(decoded) &&
        /\bthen\b/i.test(decoded);

      // Update submitted URL to exact verified blob URL if user pasted root repo
      if (fileJson.html_url) {
        onUpdateRepoUrl(fileJson.html_url);
      }

      setLiveAudit({
        status: 'success',
        checkedUrl: fileJson.html_url || canonicalFileUrl,
        repoPublic: true,
        fileFound: true,
        hasAsAINeedSoThat,
        hasGivenWhenThen,
        remoteContentPreview: decoded,
      });
    } catch {
      setLiveAudit({
        status: 'error',
        checkedUrl: project.submittedRepoUrl,
        errorMessage:
          'Unable to reach GitHub API from this browser session. Verify manually by opening the direct link in an incognito window.',
      });
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Task 3: Public GitHub User Story Template
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Ensure your public{' '}
              <span className="font-mono text-xs text-slate-900 font-semibold">
                agile-final-project
              </span>{' '}
              repository contains{' '}
              <span className="font-mono text-xs text-slate-900 font-semibold">
                .github/ISSUE_TEMPLATE/user-story.md
              </span>{' '}
              with &ldquo;As a / I need / So that&rdquo; and Gherkin
              &ldquo;Given / When / Then&rdquo; Acceptance Criteria.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText(project.userStoryTemplate, setCopiedTemplate)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {copiedTemplate ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Copied Markdown
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Markdown
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download user-story.md
            </button>
          </div>
        </div>

        {/* Repository URL Input & Live GitHub Verifier */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="repo-url-input"
              className="text-sm font-semibold text-slate-900"
            >
              Direct Public GitHub URL to user-story.md (Submit This Exact Link for Task 3)
            </label>
            <button
              type="button"
              onClick={handleUseCanonicalUrl}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Format as direct file URL
            </button>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <input
              id="repo-url-input"
              type="url"
              value={project.submittedRepoUrl}
              onChange={(e) => onUpdateRepoUrl(e.target.value)}
              placeholder="https://github.com/your-username/agile-final-project/blob/main/.github/ISSUE_TEMPLATE/user-story.md"
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <button
              type="button"
              onClick={handleVerifyLiveGithub}
              disabled={liveAudit.status === 'loading'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {liveAudit.status === 'loading' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Checking GitHub...
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5" />
                  Verify Live on GitHub
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateRepoUrl(canonicalFileUrl);
                copyText(canonicalFileUrl, setCopiedUrl);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copied Direct File URL
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Direct File URL
                </>
              )}
            </button>
          </div>

          {/* Explicit warning if user pasted only the repository homepage instead of the direct file URL */}
          {validation.hasValidGithubUrl && !validation.hasTemplatePath && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <span>
                This points to the repository page, not{' '}
                <strong className="font-mono">user-story.md</strong>. Submit the
                direct file URL so reviewers can read the template and Gherkin
                criteria immediately:
                <span className="block mt-1 font-mono text-[11px] text-amber-900 break-all">
                  {canonicalFileUrl}
                </span>
              </span>
              <button
                type="button"
                onClick={handleUseCanonicalUrl}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-800 rounded hover:bg-amber-900 whitespace-nowrap shrink-0"
              >
                Use Direct File URL
              </button>
            </div>
          )}

          {/* Static URL Format Checks */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span
              className={
                validation.hasValidGithubUrl
                  ? 'text-emerald-700 font-medium'
                  : 'text-red-700 font-medium'
              }
            >
              {validation.hasValidGithubUrl
                ? 'Valid GitHub domain'
                : 'Enter a valid https://github.com/... URL'}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span
              className={
                isExactRepoName
                  ? 'text-emerald-700 font-medium'
                  : 'text-amber-700 font-medium'
              }
            >
              {isExactRepoName
                ? 'Repository named agile-final-project'
                : 'Repository should be named agile-final-project'}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span
              className={
                validation.hasTemplatePath
                  ? 'text-emerald-700 font-medium'
                  : 'text-red-700 font-medium'
              }
            >
              {validation.hasTemplatePath
                ? 'Direct link to .github/ISSUE_TEMPLATE/user-story.md'
                : 'Must link directly to /blob/main/.github/ISSUE_TEMPLATE/user-story.md'}
            </span>
          </div>

          {/* Live GitHub Audit Result Banner */}
          {liveAudit.status === 'error' && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-900 space-y-2">
              <div className="flex items-start gap-2">
                <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed font-medium">
                  {liveAudit.errorMessage}
                </p>
              </div>
              <div className="pl-6 flex flex-wrap items-center gap-3">
                <a
                  href={sanitizeExternalUrl(githubWebCreateUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded hover:bg-blue-800"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Create .github/ISSUE_TEMPLATE/user-story.md on GitHub
                </a>
                {liveAudit.repoPublic === false && parsedRepo && (
                  <a
                    href={sanitizeExternalUrl(
                      `https://github.com/${encodeURIComponent(parsedRepo.owner)}/${encodeURIComponent(parsedRepo.repo)}/settings`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-900 bg-white border border-red-300 rounded hover:bg-red-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Make Repo Public on GitHub
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    copyText(project.userStoryTemplate, setCopiedTemplate)
                  }
                  className="text-xs font-medium text-red-900 underline"
                >
                  Copy template contents first
                </button>
              </div>
            </div>
          )}

          {liveAudit.status === 'success' && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-950 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Live GitHub File Verified Publicly Accessible
              </div>
              <div className="pl-6 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  Path:{' '}
                  <strong className="font-mono">
                    .github/ISSUE_TEMPLATE/user-story.md
                  </strong>
                </span>
                <span>
                  As a / I need / So that:{' '}
                  <strong>
                    {liveAudit.hasAsAINeedSoThat ? 'Present' : 'Missing'}
                  </strong>
                </span>
                <span>
                  Gherkin Given / When / Then:{' '}
                  <strong>
                    {liveAudit.hasGivenWhenThen ? 'Present' : 'Missing'}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Direct 1-Click GitHub Browser Creation Shortcut */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                Need to create the folder and file on GitHub? Click to open the
                exact file path in GitHub&apos;s web editor, paste the template,
                and commit.
              </span>
            </div>
            <a
              href={sanitizeExternalUrl(githubWebCreateUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Create File on GitHub
            </a>
          </div>
        </section>

        {/* Always-Visible Repository Listing & Auditable File Summary */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs text-slate-900">
              <FolderGit2 className="w-4 h-4 text-blue-700 shrink-0" />
              <span className="font-bold">agile-final-project</span>
              <span className="text-slate-400">/</span>
              <span className="font-semibold text-blue-800">.github/ISSUE_TEMPLATE</span>
              <span className="text-slate-400">/</span>
              <span className="font-semibold text-slate-900">user-story.md</span>
            </div>
            <a
              href={sanitizeExternalUrl(
                validation.hasValidGithubUrl
                  ? project.submittedRepoUrl
                  : canonicalFileUrl
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-blue-700 hover:underline break-all"
            >
              {project.submittedRepoUrl}
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 text-xs">
            {/* Column 1: Visible Folder Listing */}
            <div className="p-4 space-y-2">
              <p className="font-semibold text-slate-900">
                Repository Listing (agile-final-project)
              </p>
              <div className="font-mono text-[11px] text-slate-700 space-y-1 bg-slate-50 p-2.5 rounded border border-slate-200">
                <div>agile-final-project/</div>
                <div className="pl-3 text-blue-800 font-semibold">
                  └── .github/
                </div>
                <div className="pl-7 text-blue-800 font-semibold">
                  └── ISSUE_TEMPLATE/
                </div>
                <div className="pl-11 text-emerald-800 font-semibold">
                  └── user-story.md
                </div>
              </div>
            </div>

            {/* Column 2: User Story Clause Preview */}
            <div className="p-4 space-y-2">
              <p className="font-semibold text-slate-900">
                User Story Template (As a · I need · So that)
              </p>
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-800 space-y-1 font-mono text-[11px] leading-relaxed">
                <div>
                  <strong className="text-slate-950">As a</strong> [role]
                </div>
                <div>
                  <strong className="text-slate-950">I need</strong> [function]
                </div>
                <div>
                  <strong className="text-slate-950">So that</strong> [benefit]
                </div>
              </div>
            </div>

            {/* Column 3: Gherkin Acceptance Criteria Preview */}
            <div className="p-4 space-y-2">
              <p className="font-semibold text-slate-900">
                Acceptance Criteria (Gherkin Syntax)
              </p>
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200 text-slate-800 space-y-1 font-mono text-[11px] leading-relaxed">
                <div>
                  <strong className="text-blue-800">Given</strong> [some context]
                </div>
                <div>
                  <strong className="text-blue-800">When</strong> [certain action is taken]
                </div>
                <div>
                  <strong className="text-blue-800">Then</strong> [the outcome of action is observed]
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Two-column Editor + Live Rubric Audit & Auditable Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Markdown Editor */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <FileCode2 className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="font-mono text-xs font-semibold text-slate-800 truncate">
                  {parsedRepo?.repo || project.repoName} / .github / ISSUE_TEMPLATE / user-story.md
                </span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateTemplate(DEFAULT_USER_STORY_TEMPLATE)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Template
              </button>
            </div>
            <textarea
              value={project.userStoryTemplate}
              onChange={(e) => onUpdateTemplate(e.target.value)}
              spellCheck={false}
              rows={20}
              aria-label="User story Markdown template editor"
              className="w-full p-4 font-mono text-xs leading-relaxed text-slate-900 bg-white focus:outline-none resize-y"
            />
          </section>

          {/* Right Panel: Live 5-Point Task 3 Breakdown + Git CLI Helper */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-baseline justify-between pb-3 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Task 3 Grading Criteria
                </h2>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {pointsEarned} / 5 pts
                </span>
              </div>

              <ul className="divide-y divide-slate-100 mt-1">
                <li className="py-3.5 flex items-start gap-3">
                  {validation.hasValidGithubUrl && validation.hasTemplatePath ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">
                        Repository Path & File
                      </p>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        {validation.hasValidGithubUrl &&
                        validation.hasTemplatePath
                          ? '1 / 1 pt'
                          : '0 / 1 pt'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Public repo <span className="font-mono">agile-final-project</span>{' '}
                      with direct URL to{' '}
                      <span className="font-mono">
                        .github/ISSUE_TEMPLATE/user-story.md
                      </span>
                      .
                    </p>
                  </div>
                </li>

                <li className="py-3.5 flex items-start gap-3">
                  {validation.hasUserStoryFormat ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">
                        User Story Format
                      </p>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        {validation.hasUserStoryFormat ? '2 / 2 pts' : '0 / 2 pts'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Requires &ldquo;As a [role], I need [function], So that
                      [benefit].&rdquo;
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono">
                      <span
                        className={
                          validation.hasAsA
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        As a: {validation.hasAsA ? 'OK' : 'Missing'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          validation.hasINeed
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        I need: {validation.hasINeed ? 'OK' : 'Missing'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          validation.hasSoThat
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        So that: {validation.hasSoThat ? 'OK' : 'Missing'}
                      </span>
                    </div>
                  </div>
                </li>

                <li className="py-3.5 flex items-start gap-3">
                  {validation.hasGherkinFormat ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">
                        Gherkin Acceptance Criteria
                      </p>
                      <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                        {validation.hasGherkinFormat ? '2 / 2 pts' : '0 / 2 pts'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Requires &ldquo;Given [context], When [action], Then
                      [outcome]&rdquo; together in the Acceptance Criteria section.
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono">
                      <span
                        className={
                          validation.hasGiven
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        Given: {validation.hasGiven ? 'OK' : 'Missing'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          validation.hasWhen
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        When: {validation.hasWhen ? 'OK' : 'Missing'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={
                          validation.hasThen
                            ? 'text-emerald-700 font-semibold'
                            : 'text-red-700 font-semibold'
                        }
                      >
                        Then: {validation.hasThen ? 'OK' : 'Missing'}
                      </span>
                    </div>
                  </div>
                </li>
              </ul>
            </section>

            {/* Exact One-Shot Git CLI Commands */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-slate-500" />
                  <h3 className="text-xs font-semibold text-slate-900">
                    Push Directly via Git CLI
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(gitCommands, setCopiedGit)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  {copiedGit ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 font-mono text-[11px] leading-relaxed text-slate-800 overflow-x-auto bg-white">
                {gitCommands}
              </pre>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
