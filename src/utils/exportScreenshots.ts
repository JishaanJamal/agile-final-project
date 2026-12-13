import { AVAILABLE_LABELS, KANBAN_COLUMNS } from '../data/defaultProject';
import { ExportFormat, ProjectState, TaskLens, UserStory } from '../types/agile';
import { computeBurndownSeries } from './rubricAudit';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(last + '...').width > maxWidth && last.length > 4) {
      last = last.slice(0, -1);
    }
    if (lines.join(' ').length < text.length) {
      lines[maxLines - 1] = `${last.trimEnd()}...`;
    }
  }
  return lines;
}

function triggerDownload(
  canvas: HTMLCanvasElement,
  baseName: string,
  format: ExportFormat
): string {
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpeg' ? 0.94 : undefined;
  const dataUrl = canvas.toDataURL(mime, quality);
  const filename = `${baseName}.${format}`;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return filename;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  footerHeight: number
) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, height - footerHeight, width, footerHeight);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height - footerHeight);
  ctx.lineTo(width, height - footerHeight);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = '400 12px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    '@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).',
    width / 2,
    height - 15
  );
  ctx.textAlign = 'left';
}

export async function exportKanbanBoardScreenshot(
  project: ProjectState,
  baseName: string,
  lens: TaskLens,
  format: ExportFormat
): Promise<string> {
  const scale = 2;
  const width = 1600;

  // Compute exact column height so NO card is ever clipped at the bottom
  const maxCardsInCol = Math.max(
    1,
    ...KANBAN_COLUMNS.map(
      (col) => project.stories.filter((s) => s.column === col.id).length
    )
  );
  const cardHeight = 162;
  const cardGap = 12;
  const colHeaderHeight = 58;
  const headerHeight = 84;
  const auditStripHeight = 46;
  const boardTop = headerHeight + auditStripHeight + 20;
  const footerHeight = 42;
  const bottomPad = 24 + footerHeight;

  const colHeight = Math.max(
    480,
    colHeaderHeight + 14 + maxCardsInCol * (cardHeight + cardGap) + 12
  );
  const height = boardTop + colHeight + bottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  const avatarImg = await loadImage(project.avatarUrl);

  // Canvas background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Top Sprint Header Bar
  ctx.fillStyle = lens === 'task-5' ? '#EFF6FF' : '#FFFFFF';
  ctx.fillRect(0, 0, width, headerHeight);
  ctx.strokeStyle = lens === 'task-5' ? '#1D4ED8' : '#E2E8F0';
  ctx.lineWidth = lens === 'task-5' ? 2 : 1;
  ctx.beginPath();
  ctx.moveTo(0, headerHeight);
  ctx.lineTo(width, headerHeight);
  ctx.stroke();

  // Header Left: Sprint Title & Repo
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 21px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(project.sprint.title || 'Untitled Sprint', 28, 36);

  const titleWidth = ctx.measureText(
    project.sprint.title || 'Untitled Sprint'
  ).width;
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 17px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('/', 28 + titleWidth + 12, 36);

  ctx.fillStyle = '#334155';
  ctx.font = '500 13.5px "JetBrains Mono", monospace';
  ctx.fillText(
    `${project.githubUsername}/${project.repoName}`,
    28 + titleWidth + 28,
    36
  );

  // Sub-header metadata line
  const totalPts = project.stories.reduce((s, x) => s + (x.estimate ?? 0), 0);
  ctx.fillStyle = '#475569';
  ctx.font = '500 12.5px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(
    `${project.sprint.startDate} to ${project.sprint.endDate}  ·  Day ${project.sprint.currentDay} of ${project.sprint.durationDays}  ·  All 5 Columns Visible  ·  ${project.stories.length} Stories  ·  ${totalPts} Story Points Total`,
    28,
    62
  );

  // Header Right: Owner identity (Jamal Ahmed + @username)
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "Plus Jakarta Sans", -apple-system, sans-serif';
  const nameLabel = 'Jamal Ahmed';
  const nameW = ctx.measureText(nameLabel).width;
  ctx.fillText(nameLabel, width - 28 - nameW, 36);

  ctx.fillStyle = '#475569';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  const ownerLabel = `@${project.githubUsername}`;
  const ownerW = ctx.measureText(ownerLabel).width;
  ctx.fillText(ownerLabel, width - 28 - ownerW, 55);

  const maxRightTextW = Math.max(nameW, ownerW);
  const headerAvatarX = width - 28 - maxRightTextW - 40;
  const headerAvatarY = 26;
  drawCircularAvatar(
    ctx,
    avatarImg,
    project.displayName,
    headerAvatarX,
    headerAvatarY,
    32
  );

  // Crisp Auditable Filter & Verification Bar (shows active username filter clearly)
  const labeledCount = project.stories.filter((s) => s.labels.length > 0).length;
  const sprintedCount = project.stories.filter(
    (s) => s.sprint === project.sprint.title
  ).length;
  const assignedCount = project.stories.filter(
    (s) => s.assignee === project.githubUsername
  ).length;
  const activeStories = project.stories.filter(
    (s) => s.column === 'in-progress' || s.column === 'done'
  );
  const activeEstimated = activeStories.filter((s) => (s.estimate ?? 0) > 0).length;

  const perColLabelSummary = KANBAN_COLUMNS.map((c) => {
    const cStories = project.stories.filter((s) => s.column === c.id);
    const cLabeled = cStories.filter((s) => s.labels.length > 0).length;
    return `${c.title}: ${cLabeled}/${cStories.length} labeled`;
  }).join('  ·  ');

  ctx.fillStyle =
    lens === 'task-2' || lens === 'task-7' ? '#EFF6FF' : '#F1F5F9';
  ctx.fillRect(0, headerHeight, width, auditStripHeight);
  ctx.strokeStyle =
    lens === 'task-2' || lens === 'task-7' ? '#93C5FD' : '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerHeight + auditStripHeight);
  ctx.lineTo(width, headerHeight + auditStripHeight);
  ctx.stroke();

  if (lens === 'task-2') {
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 12px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillText(
      `02-product-backlog (All 5 Columns Labeled · ${labeledCount}/${project.stories.length}):  ${perColLabelSummary}`,
      28,
      headerHeight + 28
    );
  } else {
    // Draw visible Kanban Filter input field with active assignee:@username query
    const filterBoxX = 28;
    const filterBoxY = headerHeight + 8;
    const filterBoxW = 290;
    const filterBoxH = 30;
    drawRoundedRect(ctx, filterBoxX, filterBoxY, filterBoxW, filterBoxH, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = lens === 'task-7' ? '#1D4ED8' : '#94A3B8';
    ctx.lineWidth = lens === 'task-7' ? 2 : 1;
    ctx.stroke();

    // Magnifying glass icon
    ctx.strokeStyle = lens === 'task-7' ? '#1D4ED8' : '#64748B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(filterBoxX + 16, filterBoxY + 14, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(filterBoxX + 19.5, filterBoxY + 17.5);
    ctx.lineTo(filterBoxX + 23, filterBoxY + 21);
    ctx.stroke();

    // Active Filter Query Text
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(
      `assignee:@${project.githubUsername}`,
      filterBoxX + 31,
      filterBoxY + 19
    );

    // Active Assignee Dropdown Box next to Filter Field
    const dropX = filterBoxX + filterBoxW + 10;
    const dropW = 215;
    drawRoundedRect(ctx, dropX, filterBoxY, dropW, filterBoxH, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = lens === 'task-7' ? '#1D4ED8' : '#CBD5E1';
    ctx.lineWidth = lens === 'task-7' ? 1.5 : 1;
    ctx.stroke();

    ctx.fillStyle = '#1E3A8A';
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillText(
      `Assignee: @${project.githubUsername}`,
      dropX + 10,
      filterBoxY + 19
    );

    // Right-aligned audit status summary
    ctx.fillStyle = '#1E293B';
    ctx.font = '600 12px "Plus Jakarta Sans", -apple-system, sans-serif';
    const rightSummary =
      lens === 'task-7'
        ? `Filter Active: Showing ${assignedCount}/${project.stories.length} stories assigned to @${project.githubUsername} across all 5 columns`
        : `5/5 Columns  ·  ${labeledCount}/${project.stories.length} Labeled  ·  ${activeEstimated}/${activeStories.length} In Progress & Done Est.  ·  ${sprintedCount}/${project.stories.length} in ${project.sprint.title}`;
    ctx.fillText(rightSummary, dropX + dropW + 18, headerHeight + 28);
  }

  // 5 Columns Grid — ALL 5 columns completely inside canvas with balanced spacing
  const marginX = 28;
  const colGap = 16;
  const colWidth = (width - marginX * 2 - colGap * 4) / 5;

  KANBAN_COLUMNS.forEach((col, colIndex) => {
    const colX = marginX + colIndex * (colWidth + colGap);
    const colY = boardTop;
    const colStories = project.stories.filter((s) => s.column === col.id);
    const colLabeled = colStories.filter((s) => s.labels.length > 0).length;
    const colPts = colStories.reduce((s, x) => s + (x.estimate ?? 0), 0);

    const highlightCol =
      lens === 'task-2' ||
      ((lens === 'task-6' || lens === 'task-8') &&
        (col.id === 'in-progress' || col.id === 'done'));

    // Column Trough
    drawRoundedRect(ctx, colX, colY, colWidth, colHeight, 8);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    ctx.strokeStyle = highlightCol ? '#1D4ED8' : '#CBD5E1';
    ctx.lineWidth = highlightCol ? 2 : 1;
    ctx.stroke();

    // Column Header
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 14.5px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillText(col.title, colX + 14, colY + 25);

    ctx.fillStyle = lens === 'task-2' ? '#15803D' : '#475569';
    ctx.font = '600 11.5px "JetBrains Mono", monospace';
    ctx.fillText(
      lens === 'task-2'
        ? `${colLabeled}/${colStories.length} labeled · ${colPts} pts`
        : `${colStories.length} stories · ${colPts} pts`,
      colX + 14,
      colY + 45
    );

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(colX, colY + colHeaderHeight);
    ctx.lineTo(colX + colWidth, colY + colHeaderHeight);
    ctx.stroke();

    // Draw EVERY card in full
    let cursorY = colY + colHeaderHeight + 12;
    colStories.forEach((story) => {
      drawStoryCard(
        ctx,
        story,
        project,
        avatarImg,
        colX + 10,
        cursorY,
        colWidth - 20,
        cardHeight,
        lens
      );
      cursorY += cardHeight + cardGap;
    });
  });

  drawFooter(ctx, width, height, footerHeight);

  return triggerDownload(canvas, baseName, format);
}

function drawCircularAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  displayName: string,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img) {
    ctx.drawImage(img, x, y, size, size);
  } else {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(size * 0.45)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initials = displayName
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    ctx.fillText(initials || 'JA', x + size / 2, y + size / 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStoryCard(
  ctx: CanvasRenderingContext2D,
  story: UserStory,
  project: ProjectState,
  avatarImg: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  lens: TaskLens
) {
  const isReq9Or10 =
    story.requirementNum === 9 ||
    story.requirementNum === 10 ||
    story.number === 9 ||
    story.number === 10;

  const emphasizeCard =
    (lens === 'task-4' && isReq9Or10) ||
    ((lens === 'task-6' || lens === 'task-8') &&
      (story.column === 'in-progress' || story.column === 'done'));

  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = emphasizeCard ? '#1D4ED8' : '#CBD5E1';
  ctx.lineWidth = emphasizeCard ? 1.75 : 1;
  ctx.stroke();

  // Issue number top-right
  ctx.fillStyle = '#64748B';
  ctx.font = '600 11.5px "JetBrains Mono", monospace';
  const idText = `#${story.number}`;
  const idW = ctx.measureText(idText).width;
  ctx.fillText(idText, x + w - 12 - idW, y + 22);

  // Story Title (up to 2 lines, clean spacing)
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13px "Plus Jakarta Sans", -apple-system, sans-serif';
  const titleLines = wrapText(ctx, story.title, w - 34 - idW, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, x + 12, y + 22 + idx * 17);
  });

  // High-Contrast Label Chips Row
  const labelBoxY = y + 54;
  const highlightLabels =
    lens === 'task-2' || (lens === 'task-4' && isReq9Or10);
  if (highlightLabels) {
    drawRoundedRect(ctx, x + 8, labelBoxY - 3, w - 16, 26, 4);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  let lblX = x + 12;
  if (story.labels.length === 0) {
    ctx.fillStyle = '#B91C1C';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Missing label', lblX, labelBoxY + 13);
  } else {
    story.labels.forEach((lbl) => {
      const def = AVAILABLE_LABELS.find((l) => l.id === lbl);
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      const textW = ctx.measureText(lbl).width;
      const chipW = textW + 22;
      drawRoundedRect(ctx, lblX, labelBoxY, chipW, 20, 3);
      ctx.fillStyle = def?.bg ?? '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = def?.border ?? '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = def?.swatch ?? '#64748B';
      ctx.fillRect(lblX + 6, labelBoxY + 6.5, 7, 7);

      ctx.fillStyle = def?.text ?? '#334155';
      ctx.fillText(lbl, lblX + 17, labelBoxY + 14);
      lblX += chipW + 6;
    });
  }

  // Sprint / Milestone Line (Explicitly clear & never clipped)
  const sprintY = y + 100;
  const highlightSprint = lens === 'task-8' || lens === 'task-5';
  if (highlightSprint) {
    drawRoundedRect(ctx, x + 8, sprintY - 13, w - 16, 21, 4);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = highlightSprint ? '#1E3A8A' : '#334155';
  ctx.font = `${highlightSprint ? '700' : '500'} 11.5px "Plus Jakarta Sans", sans-serif`;
  const sprintText = wrapText(
    ctx,
    story.sprint ?? 'Unassigned sprint',
    w - 24,
    1
  )[0];
  ctx.fillText(sprintText, x + 12, sprintY);

  // Hairline footer divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 118);
  ctx.lineTo(x + w - 12, y + 118);
  ctx.stroke();

  // Footer Left: Explicit Story Point Estimate
  const footerY = y + 142;
  const estText =
    story.estimate !== null ? `Est: ${story.estimate} pts` : 'No est.';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  const estW = ctx.measureText(estText).width;
  const highlightEst =
    lens === 'task-6' &&
    (story.column === 'in-progress' || story.column === 'done');
  if (highlightEst) {
    drawRoundedRect(ctx, x + 8, footerY - 13, estW + 14, 21, 4);
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = highlightEst
    ? '#1E3A8A'
    : story.estimate !== null
      ? '#0F172A'
      : '#B91C1C';
  ctx.fillText(estText, x + 12, footerY);

  // Footer Right: Assignee Avatar + @username
  const assigneeLabel = story.assignee ? `@${story.assignee}` : 'Unassigned';
  ctx.font = '600 11.5px "JetBrains Mono", monospace';
  const maxUserW = w - estW - 50;
  const userText = wrapText(ctx, assigneeLabel, maxUserW, 1)[0];
  const userW = ctx.measureText(userText).width;
  const avatarSize = 18;
  const totalRightW = (story.assignee ? avatarSize + 6 : 0) + userW;

  if (lens === 'task-7') {
    drawRoundedRect(
      ctx,
      x + w - 12 - totalRightW - 6,
      footerY - 14,
      totalRightW + 10,
      22,
      4
    );
    ctx.fillStyle = '#EFF6FF';
    ctx.fill();
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (story.assignee) {
    drawCircularAvatar(
      ctx,
      avatarImg,
      project.displayName,
      x + w - 12 - totalRightW,
      footerY - 13,
      avatarSize
    );
  }

  ctx.fillStyle = story.assignee ? '#334155' : '#B91C1C';
  ctx.font = '600 11.5px "JetBrains Mono", monospace';
  ctx.fillText(userText, x + w - 12 - userW, footerY);
}

export async function exportBurndownScreenshot(
  project: ProjectState,
  format: ExportFormat
): Promise<string> {
  const scale = 2;
  const width = 1280;
  const footerHeight = 42;
  const height = 760 + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  const { totalPoints, completedPoints, remainingPoints, series } =
    computeBurndownSeries(project);

  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Top Header
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, 86);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 86);
  ctx.lineTo(width, 86);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(`${project.sprint.title} — Burndown Chart`, 40, 38);

  ctx.fillStyle = '#475569';
  ctx.font = '400 13px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(
    `${project.githubUsername}/${project.repoName}  ·  ${project.sprint.startDate} to ${project.sprint.endDate}  ·  Day ${project.sprint.currentDay} of ${project.sprint.durationDays}`,
    40,
    64
  );

  // Header Right: Jamal Ahmed
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 14px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Jamal Ahmed', width - 40, 48);
  ctx.textAlign = 'left';

  // KPI Strip
  const kpiY = 112;
  const kpiH = 82;
  const kpiW = width - 80;
  drawRoundedRect(ctx, 40, kpiY, kpiW, kpiH, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  const kpis = [
    { label: 'Total Sprint Scope', value: `${totalPoints} pts`, color: '#0F172A' },
    { label: 'Completed (Done)', value: `${completedPoints} pts`, color: '#15803D' },
    { label: 'Remaining Work', value: `${remainingPoints} pts`, color: '#1D4ED8' },
    {
      label: 'Sprint Progress',
      value: `${totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0}%`,
      color: '#0F172A',
    },
  ];

  const colW = kpiW / 4;
  kpis.forEach((k, idx) => {
    const cx = 40 + idx * colW;
    if (idx > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(cx, kpiY);
      ctx.lineTo(cx, kpiY + kpiH);
      ctx.stroke();
    }
    ctx.fillStyle = '#64748B';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(k.label, cx + 24, kpiY + 28);

    ctx.fillStyle = k.color;
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(k.value, cx + 24, kpiY + 62);
  });

  // Main Chart Container
  const boxX = 40;
  const boxY = 216;
  const boxW = width - 80;
  const boxH = 504;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  // Legend
  ctx.strokeStyle = '#1D4ED8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(boxX + 32, boxY + 34);
  ctx.lineTo(boxX + 58, boxY + 34);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Actual Remaining Story Points', boxX + 68, boxY + 38);

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(boxX + 310, boxY + 34);
  ctx.lineTo(boxX + 336, boxY + 34);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#475569';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Ideal Burndown Guideline', boxX + 346, boxY + 38);

  // Plot geometry
  const plotLeft = boxX + 78;
  const plotRight = boxX + boxW - 44;
  const plotTop = boxY + 72;
  const plotBottom = boxY + boxH - 64;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const maxY = Math.max(10, Math.ceil(totalPoints / 5) * 5);
  const xForIdx = (idx: number) =>
    series.length > 1 ? plotLeft + (idx / (series.length - 1)) * plotW : plotLeft;
  const yForVal = (val: number) =>
    plotBottom - (Math.max(0, val) / maxY) * plotH;

  // Gridlines & Y labels
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxY * r));
  yTicks.forEach((v) => {
    const y = yForVal(v);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${v}`, plotLeft - 14, y + 4);
  });
  ctx.textAlign = 'left';

  // Y axis rotated title
  ctx.save();
  ctx.translate(boxX + 26, plotTop + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Remaining Story Points', 0, 0);
  ctx.restore();

  // X axis labels & today marker
  series.forEach((pt, idx) => {
    const x = xForIdx(idx);
    const isToday = pt.day === project.sprint.currentDay;
    if (isToday) {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, plotTop);
      ctx.lineTo(x, plotBottom);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = isToday ? '#0F172A' : '#64748B';
    ctx.font = `${isToday ? '600' : '400'} 12px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(pt.label, x, plotBottom + 28);
  });
  ctx.textAlign = 'left';

  // Actual Area Fill
  const actualPts = series
    .map((pt, idx) => ({ pt, idx }))
    .filter((item) => item.pt.actualRemaining !== null);

  if (actualPts.length > 0) {
    const grad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
    grad.addColorStop(0, 'rgba(29, 78, 216, 0.16)');
    grad.addColorStop(1, 'rgba(29, 78, 216, 0.01)');

    ctx.beginPath();
    actualPts.forEach(({ pt, idx }, i) => {
      const x = xForIdx(idx);
      const y = yForVal(pt.actualRemaining!);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xForIdx(actualPts[actualPts.length - 1].idx), plotBottom);
    ctx.lineTo(xForIdx(actualPts[0].idx), plotBottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Ideal Line
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  series.forEach((pt, idx) => {
    const x = xForIdx(idx);
    const y = yForVal(pt.idealRemaining);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Actual Line
  if (actualPts.length > 0) {
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    actualPts.forEach(({ pt, idx }, i) => {
      const x = xForIdx(idx);
      const y = yForVal(pt.actualRemaining!);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Data point dots + value labels
    actualPts.forEach(({ pt, idx }) => {
      const x = xForIdx(idx);
      const y = yForVal(pt.actualRemaining!);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${pt.actualRemaining}`, x, y - 13);
    });
    ctx.textAlign = 'left';
  }

  drawFooter(ctx, width, height, footerHeight);

  return triggerDownload(canvas, '09-burndown-chart', format);
}
