import React from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckSquare,
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  ChevronUp,
  Equal,
} from 'lucide-react';
import { EpicColor, IssueType, StoryPriority } from '../types/agile';

export const EPIC_COLOR_STYLES: Record<
  EpicColor,
  {
    bg: string;
    text: string;
    border: string;
    solid: string;
    bar: string;
    barSoft: string;
    dot: string;
  }
> = {
  blue: {
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    border: 'border-blue-200',
    solid: 'bg-blue-600 text-white border-blue-600',
    bar: 'bg-blue-600',
    barSoft: 'bg-blue-100',
    dot: '#1D4ED8',
  },
  emerald: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    solid: 'bg-emerald-600 text-white border-emerald-600',
    bar: 'bg-emerald-600',
    barSoft: 'bg-emerald-100',
    dot: '#059669',
  },
  violet: {
    bg: 'bg-violet-50',
    text: 'text-violet-800',
    border: 'border-violet-200',
    solid: 'bg-violet-600 text-white border-violet-600',
    bar: 'bg-violet-600',
    barSoft: 'bg-violet-100',
    dot: '#7C3AED',
  },
  amber: {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    solid: 'bg-amber-400 text-amber-950 border-amber-400',
    bar: 'bg-amber-500',
    barSoft: 'bg-amber-100',
    dot: '#D97706',
  },
  slate: {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-300',
    solid: 'bg-slate-600 text-white border-slate-600',
    bar: 'bg-slate-600',
    barSoft: 'bg-slate-200',
    dot: '#475569',
  },
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  story: 'Story',
  task: 'Task',
  bug: 'Bug',
  spike: 'Spike',
};

export const PRIORITY_LABELS: Record<StoryPriority, string> = {
  highest: 'Highest',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const IssueTypeIcon: React.FC<{
  type?: IssueType;
  className?: string;
}> = ({ type = 'story', className = 'w-3.5 h-3.5' }) => {
  switch (type) {
    case 'bug':
      return (
        <span
          title="Bug"
          className={`inline-flex items-center justify-center rounded-[3px] bg-rose-600 text-white shrink-0 ${className}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
        </span>
      );
    case 'task':
      return (
        <span
          title="Task"
          className={`inline-flex items-center justify-center rounded-[3px] bg-blue-600 text-white shrink-0 ${className}`}
        >
          <CheckSquare className="w-2.5 h-2.5 stroke-[2.75]" />
        </span>
      );
    case 'spike':
      return (
        <span
          title="Spike"
          className={`inline-flex items-center justify-center rounded-[3px] bg-amber-500 text-white shrink-0 ${className}`}
        >
          <AlertCircle className="w-2.5 h-2.5 stroke-[2.75]" />
        </span>
      );
    case 'story':
    default:
      return (
        <span
          title="Story"
          className={`inline-flex items-center justify-center rounded-[3px] bg-emerald-600 text-white shrink-0 ${className}`}
        >
          <Bookmark className="w-2.5 h-2.5 fill-white stroke-white" />
        </span>
      );
  }
};

export const PriorityIcon: React.FC<{
  priority?: StoryPriority;
  className?: string;
}> = ({ priority = 'medium', className = 'w-3.5 h-3.5' }) => {
  switch (priority) {
    case 'highest':
      return (
        <span title="Highest priority" className="inline-flex shrink-0">
          <ChevronsUp className={`${className} text-orange-600 stroke-[2.5]`} />
        </span>
      );
    case 'high':
      return (
        <span title="High priority" className="inline-flex shrink-0">
          <ChevronUp className={`${className} text-orange-500 stroke-[2.5]`} />
        </span>
      );
    case 'low':
      return (
        <span title="Low priority" className="inline-flex shrink-0">
          <ChevronsDown className={`${className} text-blue-600 stroke-[2.5]`} />
        </span>
      );
    case 'medium':
    default:
      return (
        <span title="Medium priority" className="inline-flex shrink-0">
          <Equal className={`${className} text-amber-500 stroke-[2.5]`} />
        </span>
      );
  }
};

export function getIssueKey(repoName: string, number: number): string {
  const prefix = repoName
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 4);
  return `${prefix || 'AFP'}-${number}`;
}

export function getAvatarInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export const TEAM_AVATAR_FALLBACKS: Record<string, string> = {
  'priya-nair': 'PN',
  'david-chen': 'DC',
  'review-team': 'RT',
};
