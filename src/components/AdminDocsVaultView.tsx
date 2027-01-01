import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Lock,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Terminal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  ADMIN_NAME,
  DEFAULT_MARKDOWN_DOCS,
  MarkdownDocCategory,
  MarkdownDocRecord,
  buildSelfExtractingMacScript,
  buildSelfExtractingWindowsScript,
  getMacDocsOnlyCommand,
  getMacFullAppCommand,
  getWindowsDocsOnlyCommand,
  getWindowsFullAppCommand,
} from '../data/markdownDocs';
import { ProjectState } from '../types/agile';
import {
  isAdminSessionActive,
  lockAdminSession,
  safeJsonParse,
  sanitizeFilename,
  unlockAdminSession,
} from '../utils/security';

const DOCS_STORAGE_KEY = 'agile-admin-markdown-docs-v1';
const DOCS_VERSION_KEY = 'agile-admin-markdown-docs-version';
const DOCS_BUNDLE_VERSION = '2027-01-01-production-audit-fixes';

function loadDocs(): MarkdownDocRecord[] {
  try {
    const raw = localStorage.getItem(DOCS_STORAGE_KEY);
    const savedVersion = localStorage.getItem(DOCS_VERSION_KEY);
    if (!raw) {
      localStorage.setItem(DOCS_VERSION_KEY, DOCS_BUNDLE_VERSION);
      return DEFAULT_MARKDOWN_DOCS.map((d) => ({ ...d }));
    }
    const parsed = safeJsonParse<unknown>(raw, []);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(DOCS_VERSION_KEY, DOCS_BUNDLE_VERSION);
      return DEFAULT_MARKDOWN_DOCS.map((d) => ({ ...d }));
    }
    if (savedVersion !== DOCS_BUNDLE_VERSION) {
      const customDocs = parsed.filter((d) => d.category === 'Custom');
      const merged = [
        ...DEFAULT_MARKDOWN_DOCS.map((d) => ({ ...d })),
        ...customDocs,
      ];
      localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(merged));
      localStorage.setItem(DOCS_VERSION_KEY, DOCS_BUNDLE_VERSION);
      return merged;
    }
    return parsed as MarkdownDocRecord[];
  } catch {
    return DEFAULT_MARKDOWN_DOCS.map((d) => ({ ...d }));
  }
}

function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = sanitizeFilename(filename, 'document.md');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Pure React JSX Markdown renderer (no dangerouslySetInnerHTML).
 */
function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={key++} className="font-semibold text-slate-900">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[11px]"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (raw.startsWith('[')) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(raw);
      if (m) {
        const href = m[2];
        const safeHref =
          href.startsWith('http://') ||
          href.startsWith('https://') ||
          href.startsWith('./') ||
          href.startsWith('#')
            ? href
            : '#';
        tokens.push(
          <a
            key={key++}
            href={safeHref}
            target={safeHref.startsWith('http') ? '_blank' : undefined}
            rel={
              safeHref.startsWith('http') ? 'noopener noreferrer' : undefined
            }
            className="text-blue-700 underline hover:text-blue-900"
          >
            {m[1]}
          </a>
        );
      } else {
        tokens.push(raw);
      }
    }
    lastIndex = match.index + raw.length;
  }
  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

const SafeMarkdownPreview: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(
        <div
          key={key++}
          className="my-3 rounded-lg border border-slate-200 bg-slate-900 text-slate-100 overflow-hidden"
        >
          {lang && (
            <div className="px-3 py-1 bg-slate-800 text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {lang}
            </div>
          )}
          <pre className="p-3 overflow-x-auto text-[11.5px] font-mono leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Markdown table
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(line);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={key++} className="my-3 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs border border-slate-200">
            <thead className="bg-slate-50">
              <tr>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-3 py-2 border border-slate-200 font-semibold text-slate-800"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx} className="odd:bg-white even:bg-slate-50/50">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 border border-slate-200 text-slate-700"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.*)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h1
            key={key++}
            className="text-xl font-bold text-slate-900 pb-2 mb-3 border-b border-slate-200 mt-2"
          >
            {renderInline(text)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={key++}
            className="text-base font-bold text-slate-900 mt-5 mb-2"
          >
            {renderInline(text)}
          </h2>
        );
      } else {
        blocks.push(
          <h3
            key={key++}
            className="text-sm font-semibold text-slate-900 mt-4 mb-1.5"
          >
            {renderInline(text)}
          </h3>
        );
      }
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={key++} className="my-4 border-slate-200" />);
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="my-3 pl-3 py-1.5 border-l-4 border-blue-500 bg-blue-50/50 text-xs text-slate-700 rounded-r"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={key++}
          className="my-2 ml-5 list-disc space-y-1 text-xs text-slate-700"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={key++}
          className="my-2 ml-5 list-decimal space-y-1 text-xs text-slate-700"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    blocks.push(
      <p key={key++} className="my-2 text-xs leading-relaxed text-slate-700">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="max-w-3xl">{blocks}</div>;
};

interface AdminDocsVaultViewProps {
  project: ProjectState;
  onNotify: (msg: string) => void;
}

export const AdminDocsVaultView: React.FC<AdminDocsVaultViewProps> = ({
  project,
  onNotify,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(isAdminSessionActive);
  const [emailInput, setEmailInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [project.avatarUrl]);

  const [docs, setDocs] = useState<MarkdownDocRecord[]>(loadDocs);
  const [selectedId, setSelectedId] = useState<string>(
    () => loadDocs()[0]?.id ?? 'doc-readme'
  );
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'preview' | 'edit' | 'split'>('preview');
  const [draftContent, setDraftContent] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCommandsModal, setShowCommandsModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add new .md file form state
  const [adding, setAdding] = useState(false);
  const [newPath, setNewPath] = useState('docs/NEW_GUIDE.md');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MarkdownDocCategory>('Docs');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const persistDocs = (next: MarkdownDocRecord[]) => {
    setDocs(next);
    try {
      localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const selectedDoc =
    docs.find((d) => d.id === selectedId) ?? docs[0] ?? null;
  const activeContent =
    draftContent !== null ? draftContent : selectedDoc?.content ?? '';

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.path.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );
  }, [docs, query]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const res = unlockAdminSession(emailInput);
    if (res.ok) {
      setUnlocked(true);
      setAuthError(null);
      onNotify(`Admin access unlocked for ${ADMIN_NAME}`);
    } else {
      setAuthError(
        `Access denied. Only ${ADMIN_NAME} (${ADMIN_EMAIL}) is authorized to view or manage project .md files.`
      );
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setEmailInput('');
    setDraftContent(null);
    lockAdminSession('Admin locked Docs Vault');
    onNotify('Locked Admin Docs vault');
  };

  const handleSave = () => {
    if (!selectedDoc || draftContent === null) return;
    const next = docs.map((d) =>
      d.id === selectedDoc.id
        ? {
            ...d,
            content: draftContent,
            updatedAt: new Date().toISOString(),
            updatedBy: ADMIN_EMAIL,
          }
        : d
    );
    persistDocs(next);
    setDraftContent(null);
    onNotify(`Saved ${selectedDoc.path}`);
  };

  const handleCreateDoc = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPath = newPath.trim().replace(/^\/+/, '');
    if (!cleanPath) return;
    const finalPath = cleanPath.endsWith('.md') ? cleanPath : `${cleanPath}.md`;
    const title =
      newTitle.trim() ||
      finalPath
        .split('/')
        .pop()!
        .replace(/\.md$/i, '')
        .replace(/[-_]+/g, ' ');
    const created: MarkdownDocRecord = {
      id: `doc-${Date.now()}`,
      path: finalPath,
      title,
      category: newCategory,
      content: `# ${title}\n\n_Created by ${ADMIN_NAME} (${ADMIN_EMAIL})_\n\n## Overview\n\nAdd documentation content here.\n\n---\n\n@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).\n`,
      updatedAt: new Date().toISOString(),
      updatedBy: ADMIN_EMAIL,
    };
    const next = [created, ...docs];
    persistDocs(next);
    setSelectedId(created.id);
    setDraftContent(created.content);
    setMode('edit');
    setAdding(false);
    setNewTitle('');
    setNewPath('docs/NEW_GUIDE.md');
    onNotify(`Created ${created.path}`);
  };

  const handleDeleteDoc = (id: string) => {
    const target = docs.find((d) => d.id === id);
    const next = docs.filter((d) => d.id !== id);
    persistDocs(next);
    setConfirmDeleteId(null);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? '');
      setDraftContent(null);
    }
    onNotify(`Removed ${target?.path ?? 'document'}`);
  };

  const handleResetDocs = () => {
    const defaults = DEFAULT_MARKDOWN_DOCS.map((d) => ({ ...d }));
    persistDocs(defaults);
    setSelectedId(defaults[0]?.id ?? '');
    setDraftContent(null);
    onNotify('Restored all repository .md files');
  };

  const handleDownloadBundle = () => {
    const combined = docs
      .map((d) => `<!-- FILE: ${d.path} -->\n\n${d.content.trim()}\n`)
      .join('\n\n---\n\n');
    downloadTextFile(
      combined,
      `${project.repoName}-all-docs-bundle.md`,
      'text/markdown;charset=utf-8'
    );
    onNotify(`Downloaded bundle (${docs.length} .md files)`);
  };

  const copyCommand = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('Copied command to clipboard');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey((c) => (c === key ? null : c));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      onNotify('Select and copy the command manually');
    }
  };

  // One-command strings for Mac/Linux and Windows
  const paths = docs.map((d) => d.path);
  const macAppCmd = getMacFullAppCommand(
    project.repoName,
    project.githubUsername
  );
  const winAppCmd = getWindowsFullAppCommand(
    project.repoName,
    project.githubUsername
  );
  const macDocsCmd = getMacDocsOnlyCommand(
    project.repoName,
    project.githubUsername,
    paths
  );
  const winDocsCmd = getWindowsDocsOnlyCommand(
    project.repoName,
    project.githubUsername,
    paths
  );

  // Locked screen
  if (!unlocked) {
    return (
      <div className="h-full overflow-auto bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full overflow-hidden border-2 border-slate-200 bg-slate-900 text-white flex items-center justify-center shrink-0">
              {!avatarError && project.avatarUrl ? (
                <img
                  src={project.avatarUrl}
                  alt={ADMIN_NAME}
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Admin Docs (`.md`) Vault
              </h1>
              <p className="text-xs text-slate-500">
                Restricted to {ADMIN_NAME} ({ADMIN_EMAIL})
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Firebase Authentication was declined, so this vault uses a
              browser-local admin lock rather than server-verified Google Sign-In.
            </span>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Verify Admin Email
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Enter authorized admin email"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            {authError && (
              <div className="text-[11px] font-medium text-rose-600">
                {authError}
              </div>
            )}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <Unlock className="w-3.5 h-3.5" />
              Unlock Admin Docs
            </button>
          </form>

          <p className="text-[11px] text-slate-400 text-center">
            Only {ADMIN_NAME} can view, edit, add, remove, or download managed
            `.md` documentation inside this app.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      {/* Compact Header */}
      <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileText className="w-4 h-4 text-blue-700 shrink-0" />
          <h1 className="text-sm font-bold text-slate-900 truncate">
            Admin Docs (`.md`) Vault
          </h1>
          <span className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-semibold">
            {!avatarError && project.avatarUrl && (
              <img
                src={project.avatarUrl}
                alt={ADMIN_NAME}
                onError={() => setAvatarError(true)}
                className="w-4 h-4 rounded-full object-cover shrink-0"
              />
            )}
            Admin: {ADMIN_EMAIL}
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            {docs.length} files
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCommandsModal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-blue-200 bg-blue-50 text-blue-800 text-xs font-semibold hover:bg-blue-100"
          >
            <Terminal className="w-3.5 h-3.5" />
            Mac / Windows One-Command
          </button>
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            All `.md` Bundle
          </button>
          <button
            type="button"
            onClick={handleResetDocs}
            title="Reset to repository defaults"
            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* File List Sidebar */}
        <aside className="w-64 shrink-0 border-r border-slate-200 bg-slate-50 flex flex-col">
          <div className="p-2.5 border-b border-slate-200 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter .md files..."
                className="w-full pl-8 pr-2 py-1 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Add New `.md` File
            </button>
          </div>

          {adding && (
            <form
              onSubmit={handleCreateDoc}
              className="p-2.5 border-b border-blue-200 bg-blue-50/70 space-y-2 text-xs"
            >
              <input
                type="text"
                required
                value={newPath}
                onChange={(e) => setNewPath(e.target.value)}
                placeholder="docs/MY_FILE.md"
                className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-[11px]"
              />
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Document title"
                className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
              />
              <select
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as MarkdownDocCategory)
                }
                aria-label="Markdown document category"
                className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
              >
                <option value="Docs">Docs</option>
                <option value="Root">Root</option>
                <option value="Templates">Templates</option>
                <option value="Custom">Custom</option>
              </select>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-2 py-1 text-[11px] text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-blue-700 text-white text-[11px] font-semibold"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredDocs.map((doc) => {
              const isActive = doc.id === selectedDoc?.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(doc.id);
                    setDraftContent(null);
                    setConfirmDeleteId(null);
                  }}
                  className={`w-full px-2.5 py-2 rounded-md text-left transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">
                    {doc.title}
                  </div>
                  <div
                    className={`text-[10.5px] font-mono truncate ${
                      isActive ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {doc.path}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Document Viewer / Editor */}
        {selectedDoc ? (
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <div className="px-4 py-2 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="font-mono text-xs font-semibold text-slate-900 truncate">
                  {selectedDoc.path}
                </div>
                <div className="text-[10.5px] text-slate-500">
                  Category: {selectedDoc.category} · Updated{' '}
                  {new Date(selectedDoc.updatedAt).toLocaleString()}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex rounded-md border border-slate-200 overflow-hidden text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMode('preview')}
                    className={`px-2 py-1 inline-flex items-center gap-1 ${
                      mode === 'preview'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('split')}
                    className={`px-2 py-1 ${
                      mode === 'split'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Split
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className={`px-2 py-1 inline-flex items-center gap-1 ${
                      mode === 'edit'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Edit3 className="w-3 h-3" />
                    Edit
                  </button>
                </div>

                {draftContent !== null && (
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      activeContent,
                      selectedDoc.path.split('/').pop() || 'doc.md',
                      'text/markdown;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-slate-700 text-xs hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  `.md`
                </button>

                {confirmDeleteId === selectedDoc.id ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(selectedDoc.id)}
                      className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-1.5 py-1 text-[11px] text-slate-500"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedDoc.id)}
                    title="Delete file"
                    aria-label={`Delete ${selectedDoc.path}`}
                    className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 flex overflow-hidden">
              {(mode === 'edit' || mode === 'split') && (
                <textarea
                  value={activeContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  spellCheck={false}
                  aria-label={`Edit ${selectedDoc.path}`}
                  className={`p-4 font-mono text-xs leading-relaxed bg-slate-50 text-slate-900 focus:outline-none resize-none ${
                    mode === 'split'
                      ? 'w-1/2 border-r border-slate-200'
                      : 'w-full'
                  }`}
                />
              )}
              {(mode === 'preview' || mode === 'split') && (
                <div
                  className={`overflow-y-auto p-5 bg-white ${
                    mode === 'split' ? 'w-1/2' : 'w-full'
                  }`}
                >
                  <SafeMarkdownPreview content={activeContent} />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
            Select or create a Markdown file.
          </div>
        )}
      </div>

      {/* One-Command Mac / Windows Download Modal */}
      {showCommandsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowCommandsModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  One-Command Download (macOS &amp; Windows)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCommandsModal(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              {[
                {
                  key: 'mac-app',
                  label: 'macOS / Linux — Clone Full App & Run',
                  cmd: macAppCmd,
                },
                {
                  key: 'win-app',
                  label: 'Windows (PowerShell) — Clone Full App & Run',
                  cmd: winAppCmd,
                },
                {
                  key: 'mac-docs',
                  label: 'macOS / Linux — Download All .md Files Only',
                  cmd: macDocsCmd,
                },
                {
                  key: 'win-docs',
                  label: 'Windows (PowerShell) — Download All .md Files Only',
                  cmd: winDocsCmd,
                },
              ].map((block) => (
                <div key={block.key} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {block.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyCommand(block.key, block.cmd)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === block.key ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-all">
                    {block.cmd}
                  </pre>
                </div>
              ))}

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  Or download offline self-extracting installer scripts containing
                  all {docs.length} current `.md` files:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        buildSelfExtractingMacScript(docs),
                        'download-agile-docs-mac.sh',
                        'text/x-shellscript'
                      );
                      onNotify('Downloaded macOS self-extracting script');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    macOS `.sh`
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        buildSelfExtractingWindowsScript(docs),
                        'download-agile-docs-windows.ps1',
                        'text/plain'
                      );
                      onNotify('Downloaded Windows PowerShell script');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-700 text-white text-[11px] font-semibold hover:bg-blue-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Windows `.ps1`
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
