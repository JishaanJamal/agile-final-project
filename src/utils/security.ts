/**
 * Centralized client-side security utilities for Agile Kanban Submission Studio.
 *
 * Note on trust boundaries: Firebase Authentication was declined, so admin gating
 * and audit logs live strictly in browser storage. These helpers enforce strict
 * input sanitization, URL allowlisting, prototype-pollution protection, safe file
 * upload checks, idle session timeouts, and tamper-evident audit hash chaining.
 */

export const ADMIN_EMAIL = 'jamal.ahmed2@gmail.com';
export const ADMIN_SESSION_KEY = 'agile-admin-docs-unlocked-v1';
const ADMIN_SESSION_META_KEY = 'agile-admin-session-meta-v1';
const AUDIT_LOG_STORAGE_KEY = 'agile-security-audit-log-v1';
const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const MAX_AUDIT_ENTRIES = 250;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Recursively strips prototype-pollution keys from any parsed JSON value.
 */
export function stripDangerousKeys<T>(value: T, depth = 0): T {
  if (depth > 25 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(k)) continue;
    clean[k] = stripDangerousKeys(v, depth + 1);
  }
  return clean as T;
}

/**
 * Safely parses JSON from storage or external text and removes dangerous keys.
 */
export function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return stripDangerousKeys(parsed) as T;
  } catch {
    return fallback;
  }
}

/**
 * Validates external navigation URLs to allow only http/https schemes.
 */
export function sanitizeExternalUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '#';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

/**
 * Validates image src values to allow relative local assets, https URLs, or
 * safe raster base64 data URIs (explicitly rejecting javascript: and SVG data URIs).
 */
export function sanitizeImageUrl(rawUrl: string | undefined | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (trimmed.startsWith('data:')) {
    const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,[A-Za-z0-9+/=\s]+$/i.exec(
      trimmed
    );
    return match ? trimmed : '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Checks an uploaded File object before decoding into a browser canvas.
 */
export function validateImageUpload(file: File): void {
  if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error(
      'Unsupported file type. Please upload a PNG, JPG, WebP, or GIF image (SVG is blocked for safety).'
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image is too large. Maximum allowed size is 5 MB.');
  }
}

/**
 * Sanitizes filenames used in downloads, stripping traversal tokens and special chars.
 */
export function sanitizeFilename(raw: string, fallback = 'export'): string {
  const cleaned = (raw || '')
    .replace(/\.\./g, '')
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in CSV cells.
 */
export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^[ \t\r\n]+/, '');
  const dangerousPrefix = /^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedStart);
  const safe = dangerousPrefix ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Truncates and removes control characters from untrusted user text inputs.
 */
export function sanitizePlainText(raw: string, maxLength = 500): string {
  return (raw || '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .slice(0, maxLength);
}

/**
 * Checks whether the browser-local admin session is active and not expired.
 */
export function isAdminSessionActive(): boolean {
  try {
    const email = sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (email !== ADMIN_EMAIL) return false;
    const rawMeta = sessionStorage.getItem(ADMIN_SESSION_META_KEY);
    if (rawMeta) {
      const meta = safeJsonParse<{ expiresAt?: number }>(rawMeta, {});
      if (meta.expiresAt && Date.now() > meta.expiresAt) {
        lockAdminSession('Auto-locked after 30 min idle timeout');
        return false;
      }
    }
    // Refresh sliding window
    sessionStorage.setItem(
      ADMIN_SESSION_META_KEY,
      JSON.stringify({ expiresAt: Date.now() + ADMIN_IDLE_TIMEOUT_MS })
    );
    return true;
  } catch {
    return false;
  }
}

export function unlockAdminSession(emailInput: string): {
  ok: boolean;
  error?: string;
} {
  const normalized = emailInput.trim().toLowerCase();
  if (normalized !== ADMIN_EMAIL.toLowerCase()) {
    appendAuditEvent({
      category: 'security',
      action: 'admin_unlock_denied',
      actor: normalized || 'unknown',
      detail: 'Denied unauthorized admin unlock attempt.',
      severity: 'warning',
    });
    return {
      ok: false,
      error: `Access denied. Only ${ADMIN_EMAIL} is authorized.`,
    };
  }
  try {
    sessionStorage.setItem(ADMIN_SESSION_KEY, ADMIN_EMAIL);
    sessionStorage.setItem(
      ADMIN_SESSION_META_KEY,
      JSON.stringify({ expiresAt: Date.now() + ADMIN_IDLE_TIMEOUT_MS })
    );
  } catch {
    return { ok: false, error: 'Browser session storage is unavailable.' };
  }
  appendAuditEvent({
    category: 'security',
    action: 'admin_unlocked',
    actor: ADMIN_EMAIL,
    detail: 'Admin session unlocked (30-minute sliding idle timeout).',
    severity: 'info',
  });
  return { ok: true };
}

export function lockAdminSession(reason = 'Admin manually locked session'): void {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    sessionStorage.removeItem(ADMIN_SESSION_META_KEY);
  } catch {
    // ignore
  }
  appendAuditEvent({
    category: 'security',
    action: 'admin_locked',
    actor: ADMIN_EMAIL,
    detail: reason,
    severity: 'info',
  });
}

// ---------- Tamper-Evident Hash-Chained Audit Log ----------

export type AuditCategory =
  | 'security'
  | 'issue'
  | 'workflow'
  | 'export'
  | 'safe'
  | 'settings';

export type AuditSeverity = 'info' | 'warning' | 'critical';

export interface AuditEventRecord {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: string;
  actor: string;
  detail: string;
  severity: AuditSeverity;
  prevHash: string;
  hash: string;
}

/**
 * Deterministic 64-bit hex digest (FNV-1a double-lane) for synchronous hash chaining
 * that works identically in all contexts (including non-HTTPS local previews).
 */
function computeChainHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((h1 << 3) | (h1 >>> 29));
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function hashPayload(rec: Omit<AuditEventRecord, 'hash'>): string {
  const canonical = `${rec.id}|${rec.timestamp}|${rec.category}|${rec.action}|${rec.actor}|${rec.detail}|${rec.severity}|${rec.prevHash}`;
  return computeChainHash(canonical);
}

const GENESIS_HASH = '0000000000000000';

export function getAuditEvents(): AuditEventRecord[] {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    if (!raw) {
      const seedBase: Omit<AuditEventRecord, 'hash'> = {
        id: 'evt-genesis',
        timestamp: new Date().toISOString(),
        category: 'security',
        action: 'workspace_initialized',
        actor: 'system',
        detail:
          'Security guardrails enabled: safe URL checks, CSV formula neutralization, prototype-pollution stripping, and hash-chained audit logging.',
        severity: 'info',
        prevHash: GENESIS_HASH,
      };
      const genesis: AuditEventRecord = {
        ...seedBase,
        hash: hashPayload(seedBase),
      };
      localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify([genesis]));
      return [genesis];
    }
    const parsed = safeJsonParse<unknown>(raw, []);
    return Array.isArray(parsed) ? (parsed as AuditEventRecord[]) : [];
  } catch {
    return [];
  }
}

export function appendAuditEvent(event: {
  category: AuditCategory;
  action: string;
  actor: string;
  detail: string;
  severity?: AuditSeverity;
}): AuditEventRecord | null {
  try {
    const existing = getAuditEvents();
    const prevHash = existing.length > 0 ? existing[existing.length - 1].hash : GENESIS_HASH;
    const base: Omit<AuditEventRecord, 'hash'> = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      category: event.category,
      action: sanitizePlainText(event.action, 64),
      actor: sanitizePlainText(event.actor, 80),
      detail: sanitizePlainText(event.detail, 280),
      severity: event.severity ?? 'info',
      prevHash,
    };
    const record: AuditEventRecord = { ...base, hash: hashPayload(base) };
    const next = [...existing, record].slice(-MAX_AUDIT_ENTRIES);
    localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(next));
    return record;
  } catch {
    return null;
  }
}

export function verifyAuditChain(events: AuditEventRecord[]): {
  valid: boolean;
  checked: number;
  brokenAtIndex: number | null;
} {
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const expectedPrev = i === 0 ? events[0].prevHash : events[i - 1].hash;
    if (ev.prevHash !== expectedPrev) {
      return { valid: false, checked: i + 1, brokenAtIndex: i };
    }
    const expectedHash = hashPayload({
      id: ev.id,
      timestamp: ev.timestamp,
      category: ev.category,
      action: ev.action,
      actor: ev.actor,
      detail: ev.detail,
      severity: ev.severity,
      prevHash: ev.prevHash,
    });
    if (ev.hash !== expectedHash) {
      return { valid: false, checked: i + 1, brokenAtIndex: i };
    }
  }
  return { valid: true, checked: events.length, brokenAtIndex: null };
}

export function resetAuditLog(): AuditEventRecord[] {
  try {
    localStorage.removeItem(AUDIT_LOG_STORAGE_KEY);
  } catch {
    // ignore
  }
  return getAuditEvents();
}
