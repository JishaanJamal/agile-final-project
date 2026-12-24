import readmeMd from '../../README.md?raw';
import userStoryTemplateMd from '../../.github/ISSUE_TEMPLATE/user-story.md?raw';
import architectureMd from '../../docs/ARCHITECTURE.md?raw';
import jiraGuideMd from '../../docs/JIRA_SOFTWARE_GUIDE.md?raw';
import agileWorkflowMd from '../../docs/AGILE_WORKFLOW.md?raw';
import productManagementMd from '../../docs/PRODUCT_MANAGEMENT.md?raw';
import apiDataModelMd from '../../docs/API_AND_DATA_MODEL.md?raw';
import securityMd from '../../docs/SECURITY.md?raw';
import contributingMd from '../../docs/CONTRIBUTING.md?raw';
import changelogMd from '../../docs/CHANGELOG.md?raw';
import setupDownloadMd from '../../docs/SETUP_AND_DOWNLOAD.md?raw';

export const ADMIN_NAME = 'Jamal Ahmed';
export const ADMIN_EMAIL = 'jamal.ahmed2@gmail.com';

export type MarkdownDocCategory = 'Root' | 'Docs' | 'Templates' | 'Custom';

export interface MarkdownDocRecord {
  id: string;
  path: string;
  title: string;
  category: MarkdownDocCategory;
  content: string;
  updatedAt: string;
  updatedBy: string;
}

const NOW = new Date().toISOString();

export const DEFAULT_MARKDOWN_DOCS: MarkdownDocRecord[] = [
  {
    id: 'doc-readme',
    path: 'README.md',
    title: 'README (Master Overview)',
    category: 'Root',
    content: readmeMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-user-story-template',
    path: '.github/ISSUE_TEMPLATE/user-story.md',
    title: 'User Story Issue Template',
    category: 'Templates',
    content: userStoryTemplateMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-architecture',
    path: 'docs/ARCHITECTURE.md',
    title: 'Architecture Overview',
    category: 'Docs',
    content: architectureMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-jira-guide',
    path: 'docs/JIRA_SOFTWARE_GUIDE.md',
    title: 'Jira Software Suite Guide',
    category: 'Docs',
    content: jiraGuideMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-agile-workflow',
    path: 'docs/AGILE_WORKFLOW.md',
    title: 'Agile Workflow & Sprint Analytics',
    category: 'Docs',
    content: agileWorkflowMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-product-management',
    path: 'docs/PRODUCT_MANAGEMENT.md',
    title: 'Product Management & History',
    category: 'Docs',
    content: productManagementMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-api-data-model',
    path: 'docs/API_AND_DATA_MODEL.md',
    title: 'API & Data Model',
    category: 'Docs',
    content: apiDataModelMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-security',
    path: 'docs/SECURITY.md',
    title: 'Security & Admin Access Policy',
    category: 'Docs',
    content: securityMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-contributing',
    path: 'docs/CONTRIBUTING.md',
    title: 'Contributing Guide',
    category: 'Docs',
    content: contributingMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-changelog',
    path: 'docs/CHANGELOG.md',
    title: 'Changelog',
    category: 'Docs',
    content: changelogMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
  {
    id: 'doc-setup-download',
    path: 'docs/SETUP_AND_DOWNLOAD.md',
    title: 'Setup & One-Command Download',
    category: 'Docs',
    content: setupDownloadMd,
    updatedAt: NOW,
    updatedBy: ADMIN_EMAIL,
  },
];

export function getMacFullAppCommand(repoName: string, githubUser: string) {
  return `git clone https://github.com/${githubUser}/${repoName}.git && cd ${repoName} && npm install && npm run dev`;
}

export function getWindowsFullAppCommand(repoName: string, githubUser: string) {
  return `git clone https://github.com/${githubUser}/${repoName}.git; Set-Location ${repoName}; npm install; npm run dev`;
}

export function getMacDocsOnlyCommand(
  repoName: string,
  githubUser: string,
  paths: string[]
) {
  const joined = paths.join(' ');
  return `mkdir -p agile-docs/docs agile-docs/.github/ISSUE_TEMPLATE && BASE="https://raw.githubusercontent.com/${githubUser}/${repoName}/main" && for f in ${joined}; do mkdir -p "agile-docs/$(dirname "$f")" && curl -fsSL "$BASE/$f" -o "agile-docs/$f"; done && ls -la agile-docs`;
}

export function getWindowsDocsOnlyCommand(
  repoName: string,
  githubUser: string,
  paths: string[]
) {
  const quoted = paths.map((p) => `"${p}"`).join(',');
  return `$base="https://raw.githubusercontent.com/${githubUser}/${repoName}/main"; @(${quoted}) | ForEach-Object { $dest="agile-docs\\$_"; New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null; Invoke-WebRequest -Uri "$base/$_" -OutFile $dest }; Get-ChildItem -Recurse agile-docs -Filter *.md`;
}

export function buildSelfExtractingMacScript(docs: MarkdownDocRecord[]): string {
  const lines = [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'OUT_DIR="${1:-agile-docs}"',
    'echo "Writing all project .md files into $OUT_DIR..."',
  ];
  docs.forEach((doc, idx) => {
    const marker = `EOF_AGILE_DOC_${idx}`;
    lines.push(`mkdir -p "$OUT_DIR/$(dirname "${doc.path}")"`);
    lines.push(`cat <<'${marker}' > "$OUT_DIR/${doc.path}"`);
    lines.push(doc.content.replace(/\r\n/g, '\n'));
    lines.push(marker);
  });
  lines.push('echo "Done! All Markdown files saved to $OUT_DIR."');
  return lines.join('\n') + '\n';
}

export function buildSelfExtractingWindowsScript(
  docs: MarkdownDocRecord[]
): string {
  const lines = [
    '$outDir = if ($args.Count -gt 0) { $args[0] } else { "agile-docs" }',
    'Write-Host "Writing all project .md files into $outDir..."',
  ];
  docs.forEach((doc, idx) => {
    const marker = `@'`;
    const endMarker = `'@`;
    lines.push(
      `$dest = Join-Path $outDir "${doc.path.replace(/\//g, '\\')}"`
    );
    lines.push(
      'New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null'
    );
    lines.push(`$content_${idx} = ${marker}`);
    lines.push(doc.content.replace(/\r\n/g, '\n'));
    lines.push(endMarker);
    lines.push(
      `Set-Content -Path $dest -Value $content_${idx} -Encoding UTF8`
    );
  });
  lines.push('Write-Host "Done! All Markdown files saved to $outDir."');
  return lines.join('\r\n') + '\r\n';
}
