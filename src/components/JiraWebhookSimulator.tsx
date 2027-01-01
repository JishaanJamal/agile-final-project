import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Hash,
  Mail,
  Plus,
  RefreshCcw,
  Send,
  ShieldCheck,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import { KANBAN_COLUMNS } from '../data/defaultProject';
import { ADMIN_EMAIL } from '../data/markdownDocs';
import { ColumnId, ProjectState } from '../types/agile';
import {
  appendAuditEvent,
  safeJsonParse,
  sanitizePlainText,
} from '../utils/security';
import { getIssueKey } from './IssueMetaIcons';

type WebhookChannel = 'slack' | 'email';
type SimulatedStatus = 200 | 429 | 500;
type WebhookEventType =
  | 'jira:issue_updated'
  | 'jira:issue_created'
  | 'sprint_started'
  | 'deployment_succeeded';

interface WebhookEndpoint {
  id: string;
  name: string;
  channel: WebhookChannel;
  target: string; // #channel / https://hooks.slack.com/... or email
  events: WebhookEventType[];
  enabled: boolean;
  signingSecretHint: string;
}

interface DeliveryLogEntry {
  id: string;
  timestamp: string;
  endpointId: string;
  endpointName: string;
  channel: WebhookChannel;
  target: string;
  eventType: WebhookEventType;
  issueKey: string;
  issueTitle: string;
  fromStatus: string;
  toStatus: string;
  httpStatus: SimulatedStatus;
  latencyMs: number;
  attempt: number;
  signaturePreview: string;
}

const ENDPOINTS_KEY = 'jira-sim-webhook-endpoints-v1';
const LOGS_KEY = 'jira-sim-webhook-logs-v1';

const DEFAULT_ENDPOINTS: WebhookEndpoint[] = [
  {
    id: 'wh-slack-1',
    name: 'Slack — Release Updates',
    channel: 'slack',
    target: 'https://hooks.slack.com/services/SIMULATED/AGILE/RELEASE',
    events: ['jira:issue_updated', 'sprint_started', 'deployment_succeeded'],
    enabled: true,
    signingSecretHint: 'whsec_••••••••9f3a',
  },
  {
    id: 'wh-email-1',
    name: 'Email — Lead & Stakeholders',
    channel: 'email',
    target: ADMIN_EMAIL,
    events: ['jira:issue_updated', 'jira:issue_created'],
    enabled: true,
    signingSecretHint: 'hmac_••••••••4c1d',
  },
];

function validateSimulatedTarget(channel: WebhookChannel, raw: string): {
  ok: boolean;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'Target is required.' };
  if (channel === 'email') {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    return emailOk
      ? { ok: true }
      : { ok: false, error: 'Enter a valid email address.' };
  }
  // Slack / HTTPS webhook validation: block javascript:, http:, loopback, private IPs, metadata endpoint
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { ok: false, error: 'Webhook endpoints must use HTTPS.' };
    }
    const host = parsed.hostname.toLowerCase();
    const blocked =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
    if (blocked) {
      return {
        ok: false,
        error: 'Blocked internal/loopback host for SSRF safety.',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Enter a valid HTTPS webhook URL.' };
  }
}

function fakeHmacPreview(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c + h1;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `sha256=${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}…`;
}

export const JiraWebhookSimulator: React.FC<{
  project: ProjectState;
  onNotify: (msg: string) => void;
}> = ({ project, onNotify }) => {
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>(() => {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(ENDPOINTS_KEY), DEFAULT_ENDPOINTS);
    return Array.isArray(parsed) ? (parsed as WebhookEndpoint[]) : DEFAULT_ENDPOINTS;
  });
  const [logs, setLogs] = useState<DeliveryLogEntry[]>(() => {
    const parsed = safeJsonParse<unknown>(localStorage.getItem(LOGS_KEY), []);
    return Array.isArray(parsed) ? (parsed as DeliveryLogEntry[]) : [];
  });
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Add endpoint form
  const [adding, setAdding] = useState(false);
  const [epName, setEpName] = useState('');
  const [epChannel, setEpChannel] = useState<WebhookChannel>('slack');
  const [epTarget, setEpTarget] = useState('');
  const [epError, setEpError] = useState<string | null>(null);

  // Simulation controls
  const [selectedStoryId, setSelectedStoryId] = useState(
    project.stories[0]?.id ?? ''
  );
  const [eventType, setEventType] = useState<WebhookEventType>('jira:issue_updated');
  const [fromCol, setFromCol] = useState<ColumnId>('in-progress');
  const [toCol, setToCol] = useState<ColumnId>('done');
  const [simStatus, setSimStatus] = useState<SimulatedStatus>(200);
  const [copiedPayload, setCopiedPayload] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(ENDPOINTS_KEY, JSON.stringify(endpoints));
    } catch {
      // ignore
    }
  }, [endpoints]);

  useEffect(() => {
    try {
      localStorage.setItem(LOGS_KEY, JSON.stringify(logs.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [logs]);

  const selectedStory =
    project.stories.find((s) => s.id === selectedStoryId) ??
    project.stories[0] ??
    null;

  const colTitle = (id: ColumnId) =>
    KANBAN_COLUMNS.find((c) => c.id === id)?.title ?? id;

  const payload = useMemo(() => {
    const issueKey = selectedStory
      ? getIssueKey(project.repoName, selectedStory.number)
      : 'PROJ-1';
    return {
      webhookEvent: eventType,
      simulated: true,
      timestamp: new Date().toISOString(),
      user: {
        displayName: project.displayName,
        accountId: project.githubUsername,
      },
      issue: {
        key: issueKey,
        summary: selectedStory?.title ?? 'Sample issue',
        issueType: selectedStory?.issueType ?? 'story',
        priority: selectedStory?.priority ?? 'medium',
        storyPoints: selectedStory?.estimate ?? 3,
        assignee: selectedStory?.assignee ?? project.githubUsername,
        sprint: project.sprint.title,
      },
      changelog: {
        items: [
          {
            field: 'status',
            fromString: colTitle(fromCol),
            toString: colTitle(toCol),
          },
        ],
      },
    };
  }, [selectedStory, project, eventType, fromCol, toCol]);

  const payloadJson = JSON.stringify(payload, null, 2);
  const sigHeader = fakeHmacPreview(payloadJson);

  const handleAddEndpoint = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizePlainText(epName.trim(), 80);
    const check = validateSimulatedTarget(epChannel, epTarget);
    if (!cleanName) {
      setEpError('Endpoint name is required.');
      return;
    }
    if (!check.ok) {
      setEpError(check.error ?? 'Invalid target.');
      return;
    }
    const created: WebhookEndpoint = {
      id: `wh-${Date.now()}`,
      name: cleanName,
      channel: epChannel,
      target: epTarget.trim(),
      events: ['jira:issue_updated', 'jira:issue_created'],
      enabled: true,
      signingSecretHint: `hmac_••••••••${Math.random().toString(16).slice(2, 6)}`,
    };
    setEndpoints((prev) => [created, ...prev]);
    setEpName('');
    setEpTarget('');
    setEpError(null);
    setAdding(false);
    appendAuditEvent({
      category: 'workflow',
      action: 'webhook_endpoint_added',
      actor: project.displayName,
      detail: `Registered simulated ${epChannel} webhook "${cleanName}".`,
    });
    onNotify(`Added simulated ${epChannel} webhook`);
  };

  const fireSimulation = () => {
    const active = endpoints.filter(
      (ep) => ep.enabled && ep.events.includes(eventType)
    );
    if (active.length === 0) {
      onNotify('No enabled endpoints subscribed to this event type.');
      return;
    }
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const newEntries: DeliveryLogEntry[] = active.map((ep, idx) => ({
      id: `dl-${Date.now()}-${idx}`,
      timestamp: now,
      endpointId: ep.id,
      endpointName: ep.name,
      channel: ep.channel,
      target: ep.target,
      eventType,
      issueKey: payload.issue.key,
      issueTitle: payload.issue.summary,
      fromStatus: colTitle(fromCol),
      toStatus: colTitle(toCol),
      httpStatus: simStatus,
      latencyMs: Math.round(45 + Math.random() * 140),
      attempt: 1,
      signaturePreview: sigHeader,
    }));
    setLogs((prev) => [...newEntries, ...prev].slice(0, 60));
    appendAuditEvent({
      category: 'workflow',
      action: 'webhook_simulated',
      actor: project.displayName,
      detail: `Simulated ${eventType} for ${payload.issue.key} (${colTitle(fromCol)} → ${colTitle(toCol)}) to ${active.length} endpoint(s) [HTTP ${simStatus}].`,
      severity: simStatus >= 400 ? 'warning' : 'info',
    });
    onNotify(
      `Simulated ${active.length} notification(s) · HTTP ${simStatus}`
    );
  };

  const retryEntry = (entry: DeliveryLogEntry) => {
    const retried: DeliveryLogEntry = {
      ...entry,
      id: `dl-retry-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      httpStatus: 200,
      latencyMs: Math.round(50 + Math.random() * 90),
      attempt: entry.attempt + 1,
    };
    setLogs((prev) => [retried, ...prev].slice(0, 60));
    onNotify(`Retry succeeded for ${entry.endpointName} (HTTP 200)`);
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(payloadJson);
      setCopiedPayload(true);
      onNotify('Copied simulated webhook payload');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPayload(false);
        copyTimerRef.current = null;
      }, 1600);
    } catch {
      onNotify('Copy payload manually');
    }
  };

  return (
    <div className="space-y-4">
      {/* Honest Simulation Banner */}
      <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-[11.5px] text-blue-950 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
          <span>
            <strong>Sandbox Simulation:</strong> Outbound requests are simulated locally so you can safely test Slack/email notifications, HMAC signatures, and retry logic without sending real external traffic.
          </span>
        </span>
        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-800">
          HTTPS &amp; SSRF Guard Active
        </span>
      </div>

      {/* Trigger Simulator Control Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Webhook className="w-4 h-4 text-indigo-600" />
            Trigger Simulated Issue Transition Event
          </h2>
          <button
            type="button"
            onClick={fireSimulation}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            Fire Simulated Event
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <div className="lg:col-span-2">
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
              Issue
            </label>
            <select
              value={selectedStory?.id ?? ''}
              onChange={(e) => setSelectedStoryId(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
            >
              {project.stories.map((s) => (
                <option key={s.id} value={s.id}>
                  {getIssueKey(project.repoName, s.number)} — {s.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
              Event Type
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as WebhookEventType)}
              className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white font-mono text-[11px]"
            >
              <option value="jira:issue_updated">jira:issue_updated</option>
              <option value="jira:issue_created">jira:issue_created</option>
              <option value="sprint_started">sprint_started</option>
              <option value="deployment_succeeded">deployment_succeeded</option>
            </select>
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
              Transition (From → To)
            </label>
            <div className="flex items-center gap-1">
              <select
                value={fromCol}
                onChange={(e) => setFromCol(e.target.value as ColumnId)}
                className="flex-1 min-w-0 px-1.5 py-1.5 border border-slate-300 rounded-md bg-white text-[11px]"
              >
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title.split(' ')[0]}
                  </option>
                ))}
              </select>
              <span className="text-slate-400">→</span>
              <select
                value={toCol}
                onChange={(e) => setToCol(e.target.value as ColumnId)}
                className="flex-1 min-w-0 px-1.5 py-1.5 border border-slate-300 rounded-md bg-white text-[11px]"
              >
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title.split(' ')[0]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
              Simulated Response
            </label>
            <select
              value={simStatus}
              onChange={(e) => setSimStatus(Number(e.target.value) as SimulatedStatus)}
              className="w-full px-2 py-1.5 border border-slate-300 rounded-md bg-white font-mono text-[11px]"
            >
              <option value={200}>200 OK (Delivered)</option>
              <option value={429}>429 Rate Limited</option>
              <option value={500}>500 Server Error</option>
            </select>
          </div>
        </div>
      </section>

      {/* Live Slack & Email Notification Previews */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Slack Block Kit Preview */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-emerald-600" />
              Slack Notification Preview (#agile-releases)
            </span>
            <span className="text-[10px] font-mono text-slate-500">Block Kit</span>
          </div>
          <div className="p-3.5">
            <div className="rounded-md border-l-4 border-indigo-600 bg-slate-50/80 p-3 space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold">
                  JIRA BOT
                </span>
                <span className="text-slate-500 text-[11px]">
                  {project.displayName} triggered <strong>{eventType}</strong>
                </span>
              </div>
              <div className="font-semibold text-slate-900">
                [{payload.issue.key}] {payload.issue.summary}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700">
                <span>
                  Status:{' '}
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 font-medium">
                    {colTitle(fromCol)}
                  </span>{' '}
                  →{' '}
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                    {colTitle(toCol)}
                  </span>
                </span>
                <span>· Points: {payload.issue.storyPoints}</span>
                <span>· Assignee: @{payload.issue.assignee}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Email Preview */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-blue-600" />
              Email Notification Preview
            </span>
            <span className="text-[10px] font-mono text-slate-500">HTML/Text</span>
          </div>
          <div className="p-3.5 space-y-1.5 text-xs">
            <div className="text-[11px] text-slate-500 font-mono">
              To: <strong className="text-slate-800">{ADMIN_EMAIL}</strong>
            </div>
            <div className="font-semibold text-slate-900 border-b border-slate-100 pb-1.5">
              Subject: [{payload.issue.key}] moved to {colTitle(toCol)} — {payload.issue.summary}
            </div>
            <p className="text-[11.5px] text-slate-600 leading-relaxed pt-0.5">
              Hi team, <strong>{project.displayName}</strong> transitioned{' '}
              <strong>{payload.issue.key}</strong> from {colTitle(fromCol)} to{' '}
              <strong>{colTitle(toCol)}</strong> during {project.sprint.title} (Priority:{' '}
              {payload.issue.priority}, Estimate: {payload.issue.storyPoints} pts).
            </p>
          </div>
        </section>
      </div>

      {/* Configured Endpoints + Payload Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">
              Configured Webhook Endpoints ({endpoints.length})
            </h3>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
            >
              <Plus className="w-3 h-3" />
              Add Endpoint
            </button>
          </div>

          {adding && (
            <form
              onSubmit={handleAddEndpoint}
              className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2 text-xs"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={epName}
                  onChange={(e) => setEpName(e.target.value)}
                  placeholder="Endpoint name"
                  className="flex-1 px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <select
                  value={epChannel}
                  onChange={(e) => {
                    setEpChannel(e.target.value as WebhookChannel);
                    setEpError(null);
                  }}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                >
                  <option value="slack">Slack (HTTPS)</option>
                  <option value="email">Email</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={epTarget}
                onChange={(e) => {
                  setEpTarget(e.target.value);
                  setEpError(null);
                }}
                placeholder={
                  epChannel === 'slack'
                    ? 'https://hooks.slack.com/services/...'
                    : 'alerts@example.com'
                }
                className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-[11px]"
              />
              {epError && (
                <div className="text-[11px] font-medium text-rose-600">
                  {epError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-2 py-1 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded bg-blue-700 text-white font-semibold"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {endpoints.map((ep) => (
              <div
                key={ep.id}
                className="rounded-lg border border-slate-200 p-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                        ep.channel === 'slack'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {ep.channel}
                    </span>
                    <span className="font-semibold text-slate-900 truncate">
                      {ep.name}
                    </span>
                  </div>
                  <div className="text-[10.5px] font-mono text-slate-500 truncate mt-0.5">
                    {ep.target} · {ep.signingSecretHint}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEndpoints((prev) =>
                      prev.map((x) =>
                        x.id === ep.id ? { ...x, enabled: !x.enabled } : x
                      )
                    )
                  }
                  className={`px-2 py-0.5 rounded border text-[10.5px] font-semibold ${
                    ep.enabled
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-100 border-slate-200 text-slate-500'
                  }`}
                >
                  {ep.enabled ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEndpoints((prev) => prev.filter((x) => x.id !== ep.id))
                  }
                  className="text-slate-400 hover:text-rose-600"
                  aria-label="Delete endpoint"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
          <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 font-mono text-[11px]">
              X-Hub-Signature-256: {sigHeader}
            </span>
            <button
              type="button"
              onClick={copyJson}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-semibold text-slate-700"
            >
              {copiedPayload ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {copiedPayload ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="p-3 text-[10.5px] font-mono bg-slate-950 text-emerald-300 overflow-x-auto max-h-[210px] leading-relaxed flex-1">
            {payloadJson}
          </pre>
        </section>
      </div>

      {/* Delivery Log */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">
            Simulated Delivery History ({logs.length})
          </h3>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-[11px] text-slate-500 hover:text-rose-700"
            >
              Clear history
            </button>
          )}
        </div>
        {logs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Click <strong>Fire Simulated Event</strong> above to test Slack and email deliveries.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[700px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Timestamp</th>
                  <th className="px-3 py-2 font-semibold">Endpoint</th>
                  <th className="px-3 py-2 font-semibold">Event &amp; Transition</th>
                  <th className="px-3 py-2 font-semibold text-center">Status</th>
                  <th className="px-3 py-2 font-semibold text-right">Latency</th>
                  <th className="px-3 py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono text-[10.5px] text-slate-500">
                      {entry.timestamp}
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-semibold text-slate-900">
                        {entry.endpointName}
                      </span>
                      <div className="text-[10px] font-mono text-slate-500">
                        #{entry.attempt} · {entry.channel.toUpperCase()}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[11px]">
                      <span className="font-mono font-bold text-slate-800">
                        {entry.issueKey}
                      </span>{' '}
                      · {entry.fromStatus} → <strong>{entry.toStatus}</strong>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10.5px] font-bold ${
                          entry.httpStatus === 200
                            ? 'bg-emerald-100 text-emerald-800'
                            : entry.httpStatus === 429
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {entry.httpStatus === 200 ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        HTTP {entry.httpStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-600">
                      {entry.latencyMs} ms
                    </td>
                    <td className="px-3 py-2 text-right">
                      {entry.httpStatus !== 200 ? (
                        <button
                          type="button"
                          onClick={() => retryEntry(entry)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-800 text-[10.5px] font-semibold hover:bg-indigo-100"
                        >
                          <RefreshCcw className="w-3 h-3" />
                          Retry
                        </button>
                      ) : (
                        <span className="text-[10.5px] text-slate-400">OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
