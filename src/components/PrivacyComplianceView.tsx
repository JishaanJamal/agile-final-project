import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileWarning,
  Globe2,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { ADMIN_EMAIL, ADMIN_NAME } from '../data/markdownDocs';
import { ProjectState } from '../types/agile';
import {
  appendAuditEvent,
  neutralizeCsvCell,
  safeJsonParse,
  sanitizeFilename,
  sanitizePlainText,
} from '../utils/security';

type ComplianceStatus = 'implemented' | 'in-progress' | 'planned' | 'na';
type HubTab = 'frameworks' | 'dsar' | 'breaches' | 'privacy-rights';

interface ControlItem {
  id: string;
  ref: string;
  title: string;
  description: string;
  defaultStatus: ComplianceStatus;
}

interface ActFramework {
  id: string;
  code: string;
  name: string;
  region: string;
  authority: string;
  breachWindow: string;
  penaltySummary: string;
  badgeColor: string;
  controls: ControlItem[];
}

const FRAMEWORKS: ActFramework[] = [
  {
    id: 'dpdp',
    code: 'DPDP 2023',
    name: 'Digital Personal Data Protection Act, 2023',
    region: 'India',
    authority: 'Data Protection Board of India (DPBI)',
    breachWindow: 'Prompt notification to DPBI & affected Data Principals',
    penaltySummary: 'Up to ₹250 crore per breach for security safeguard failures',
    badgeColor: 'bg-orange-50 text-orange-800 border-orange-200',
    controls: [
      {
        id: 'dpdp-1',
        ref: 'Sec. 5',
        title: 'Clear, Plain-Language Consent Notice',
        description: 'Inform Data Principals of collected data, purpose, rights, and Grievance Officer contact.',
        defaultStatus: 'implemented',
      },
      {
        id: 'dpdp-2',
        ref: 'Sec. 6',
        title: 'Free, Specific & Withdrawable Consent',
        description: 'Obtain explicit consent and allow withdrawal as easily as it was given.',
        defaultStatus: 'implemented',
      },
      {
        id: 'dpdp-3',
        ref: 'Sec. 8(5)',
        title: 'Reasonable Security Safeguards',
        description: 'CSP, formula-safe CSV exports, upload filtering, and tamper-evident audit logging.',
        defaultStatus: 'implemented',
      },
      {
        id: 'dpdp-4',
        ref: 'Sec. 8(6)',
        title: 'Personal Data Breach Notification Process',
        description: 'Maintain incident log and prompt escalation to DPBI and affected individuals.',
        defaultStatus: 'in-progress',
      },
      {
        id: 'dpdp-5',
        ref: 'Sec. 9',
        title: 'Children’s Data & Parental Consent',
        description: 'Prohibit tracking/behavioral monitoring of children under 18 without verifiable consent.',
        defaultStatus: 'implemented',
      },
      {
        id: 'dpdp-6',
        ref: 'Sec. 11–14',
        title: 'Data Principal Rights & Grievance Redressal',
        description: 'Access, correction, erasure, nomination, and published Grievance Officer contact.',
        defaultStatus: 'implemented',
      },
      {
        id: 'dpdp-7',
        ref: 'Sec. 10',
        title: 'Significant Data Fiduciary DPO & DPIA',
        description: 'Designate DPO and run periodic Data Protection Impact Assessments if classified as SDF.',
        defaultStatus: 'planned',
      },
    ],
  },
  {
    id: 'gdpr',
    code: 'GDPR',
    name: 'General Data Protection Regulation (EU 2016/679)',
    region: 'European Union / EEA',
    authority: 'National Supervisory Authorities (DPAs)',
    breachWindow: '72 hours from awareness to Supervisory Authority',
    penaltySummary: 'Up to €20M or 4% of global annual turnover',
    badgeColor: 'bg-blue-50 text-blue-800 border-blue-200',
    controls: [
      {
        id: 'gdpr-1',
        ref: 'Art. 5',
        title: 'Data Minimization & Purpose Limitation',
        description: 'Collect only fields strictly required for Agile project tracking; zero ad trackers.',
        defaultStatus: 'implemented',
      },
      {
        id: 'gdpr-2',
        ref: 'Art. 6',
        title: 'Documented Lawful Basis',
        description: 'Map legitimate interest, contract, or consent for each processing activity.',
        defaultStatus: 'in-progress',
      },
      {
        id: 'gdpr-3',
        ref: 'Art. 15–20',
        title: 'DSAR, Erasure & Data Portability (30-day SLA)',
        description: 'Self-service JSON export (portability) and local erasure tools built in.',
        defaultStatus: 'implemented',
      },
      {
        id: 'gdpr-4',
        ref: 'Art. 25',
        title: 'Privacy by Design & by Default',
        description: 'Local-first storage, least-privilege session timeouts, and zero third-party pixels.',
        defaultStatus: 'implemented',
      },
      {
        id: 'gdpr-5',
        ref: 'Art. 32',
        title: 'Security of Processing & Auditability',
        description: 'Sanitized inputs, sandboxed report rendering, and hash-chained activity logs.',
        defaultStatus: 'implemented',
      },
      {
        id: 'gdpr-6',
        ref: 'Art. 33–34',
        title: '72-Hour Breach Reporting Workflow',
        description: 'Track incident discovery time and supervisory authority deadline.',
        defaultStatus: 'in-progress',
      },
      {
        id: 'gdpr-7',
        ref: 'Art. 35',
        title: 'DPIA for High-Risk Processing',
        description: 'Assess risks before deploying automated profiling or cross-border transfers.',
        defaultStatus: 'planned',
      },
    ],
  },
  {
    id: 'uk-gdpr',
    code: 'UK GDPR',
    name: 'UK GDPR & Data Protection Act 2018',
    region: 'United Kingdom',
    authority: 'Information Commissioner’s Office (ICO)',
    breachWindow: '72 hours to ICO for notifiable breaches',
    penaltySummary: 'Up to £17.5M or 4% of global annual turnover',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    controls: [
      {
        id: 'uk-1',
        ref: 'ICO-1',
        title: 'Lawful Basis & Transparency Notice',
        description: 'Clearly explain data stored in browser and contact point for inquiries.',
        defaultStatus: 'implemented',
      },
      {
        id: 'uk-2',
        ref: 'ICO-2',
        title: 'International Transfers (IDTA / Adequacy)',
        description: 'Verify adequacy decisions or International Data Transfer Agreement when hosting externally.',
        defaultStatus: 'planned',
      },
      {
        id: 'uk-3',
        ref: 'ICO-3',
        title: 'One-Month SAR Fulfillment SLA',
        description: 'Track subject access requests inside the DSR register with target dates.',
        defaultStatus: 'implemented',
      },
    ],
  },
  {
    id: 'ccpa',
    code: 'CCPA / CPRA',
    name: 'California Consumer Privacy Act & CPRA',
    region: 'California, USA',
    authority: 'California Privacy Protection Agency (CPPA)',
    breachWindow: 'Most expedient time possible without unreasonable delay',
    penaltySummary: '$2,500–$7,500 per violation + statutory private right for breaches',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    controls: [
      {
        id: 'ccpa-1',
        ref: '§1798.100',
        title: 'Notice at Collection & Right to Know',
        description: 'Full local data inventory shows every stored key and its byte size.',
        defaultStatus: 'implemented',
      },
      {
        id: 'ccpa-2',
        ref: '§1798.105',
        title: 'Right to Delete & Correct (45-day SLA)',
        description: 'Inline record editing and two-step Right to Erasure reset supported.',
        defaultStatus: 'implemented',
      },
      {
        id: 'ccpa-3',
        ref: '§1798.120',
        title: 'No Sale or Cross-Context Sharing of Personal Data',
        description: 'Zero advertising brokers, tracking pixels, or data resale integrations.',
        defaultStatus: 'implemented',
      },
      {
        id: 'ccpa-4',
        ref: '§1798.135',
        title: 'Honor Global Privacy Control (GPC) Signals',
        description: 'Respect browser opt-out preference signals automatically.',
        defaultStatus: 'in-progress',
      },
    ],
  },
  {
    id: 'iso27001',
    code: 'ISO 27001',
    name: 'ISO/IEC 27001:2022 & ISO 27701 (ISMS / PIMS)',
    region: 'International',
    authority: 'Accredited Certification Bodies',
    breachWindow: 'Defined in Incident Response SOP (Clause A.5.24–26)',
    penaltySummary: 'Contractual / certification suspension risk',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    controls: [
      {
        id: 'iso-1',
        ref: 'A.5.15',
        title: 'Access Control & Least Privilege',
        description: 'Admin-only controls gated with 30-min sliding session idle timeout.',
        defaultStatus: 'implemented',
      },
      {
        id: 'iso-2',
        ref: 'A.8.15',
        title: 'Event Logging & Integrity Monitoring',
        description: 'Tamper-evident hash-chained Audit Log tracking privileged events.',
        defaultStatus: 'implemented',
      },
      {
        id: 'iso-3',
        ref: 'A.8.28',
        title: 'Secure Coding & Input Validation',
        description: 'Centralized URL/image sanitization, prototype-pollution stripping, CSP headers.',
        defaultStatus: 'implemented',
      },
      {
        id: 'iso-4',
        ref: 'Cl. 6.1',
        title: 'Qualitative Risk Assessment Matrix',
        description: 'Integrated 5×5 Likelihood × Impact matrix in SAFe PI Planning.',
        defaultStatus: 'implemented',
      },
      {
        id: 'iso-5',
        ref: 'Cl. 9.2',
        title: 'Independent Internal Audit & Management Review',
        description: 'Schedule annual external penetration testing & ISMS review if deployed to production.',
        defaultStatus: 'planned',
      },
    ],
  },
  {
    id: 'soc2',
    code: 'SOC 2',
    name: 'AICPA SOC 2 Type II (Trust Services Criteria)',
    region: 'North America / Global',
    authority: 'AICPA Licensed CPA Firms',
    breachWindow: 'Per customer SLA & incident response policy',
    penaltySummary: 'Enterprise procurement & trust impact',
    badgeColor: 'bg-violet-50 text-violet-800 border-violet-200',
    controls: [
      {
        id: 'soc-1',
        ref: 'CC6.1',
        title: 'Logical Access Security & Server Auth Readiness',
        description: 'Client-side session timeouts active; server-verified auth recommended before shared deployment.',
        defaultStatus: 'in-progress',
      },
      {
        id: 'soc-2',
        ref: 'CC7.2',
        title: 'Security Event Monitoring & Anomalies',
        description: 'Denied admin unlock attempts recorded with warning severity.',
        defaultStatus: 'implemented',
      },
      {
        id: 'soc-3',
        ref: 'CC8.1',
        title: 'Change Management & Audit Trail',
        description: 'Workflow guards, versioned releases, and CHANGELOG documentation maintained.',
        defaultStatus: 'implemented',
      },
    ],
  },
  {
    id: 'nist',
    code: 'NIST CSF 2.0',
    name: 'NIST Cybersecurity Framework 2.0',
    region: 'USA / Global',
    authority: 'NIST (Voluntary Benchmark)',
    breachWindow: 'Aligned to organizational IRP & federal guidelines',
    penaltySummary: 'Required by many enterprise & public-sector buyers',
    badgeColor: 'bg-sky-50 text-sky-800 border-sky-200',
    controls: [
      {
        id: 'nist-1',
        ref: 'GV.OC',
        title: 'Govern: Legal & Privacy Context Mapping',
        description: 'All relevant international acts mapped inside this Compliance Hub.',
        defaultStatus: 'implemented',
      },
      {
        id: 'nist-2',
        ref: 'PR.DS',
        title: 'Protect: Data Security & Export Integrity',
        description: 'Formula-safe CSVs, safe file upload allowlist, and backup schema validation.',
        defaultStatus: 'implemented',
      },
      {
        id: 'nist-3',
        ref: 'DE / RS',
        title: 'Detect & Respond: Hash-Chain Verification',
        description: 'One-click chain integrity verification and breach tracker.',
        defaultStatus: 'implemented',
      },
      {
        id: 'nist-4',
        ref: 'RC.RP',
        title: 'Recover: Backup & Restore Procedures',
        description: 'One-click JSON backup export and validated restore workflow.',
        defaultStatus: 'implemented',
      },
    ],
  },
  {
    id: 'hipaa',
    code: 'HIPAA',
    name: 'Health Insurance Portability & Accountability Act',
    region: 'United States (Healthcare)',
    authority: 'HHS Office for Civil Rights (OCR)',
    breachWindow: '60 days from discovery (HHS + individuals)',
    penaltySummary: '$137–$68,928+ per violation (up to $2M+/year per tier)',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    controls: [
      {
        id: 'hip-1',
        ref: '§164.312',
        title: 'PHI Scope Assessment (No ePHI Stored)',
        description: 'Mark N/A unless workspace is extended to store patient health data.',
        defaultStatus: 'na',
      },
      {
        id: 'hip-2',
        ref: '§164.312(b)',
        title: 'Audit Controls & Activity Logging',
        description: 'Tamper-evident local audit trail ready as baseline.',
        defaultStatus: 'implemented',
      },
      {
        id: 'hip-3',
        ref: 'BAA',
        title: 'Business Associate Agreements & Server Encryption',
        description: 'Required before storing any regulated health data on cloud servers.',
        defaultStatus: 'planned',
      },
    ],
  },
  {
    id: 'apac-latam',
    code: 'PDPA / PIPEDA / LGPD',
    name: 'Singapore PDPA, Canada PIPEDA & Brazil LGPD',
    region: 'Singapore · Canada · Brazil',
    authority: 'PDPC · OPC · ANPD',
    breachWindow: 'PDPA: 3 days · LGPD: reasonable (3 biz days guidance) · PIPEDA: ASAP',
    penaltySummary: 'Up to 10% SG turnover / 2% BR revenue (R$50M cap)',
    badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
    controls: [
      {
        id: 'ap-1',
        ref: 'DPO',
        title: 'Designated Data Protection Officer Contact',
        description: 'Published contact in Privacy Notice & Compliance Hub.',
        defaultStatus: 'implemented',
      },
      {
        id: 'ap-2',
        ref: 'X-Border',
        title: 'Cross-Border Transfer Safeguards',
        description: 'Review data residency & SCCs before enabling cloud sync.',
        defaultStatus: 'planned',
      },
      {
        id: 'ap-3',
        ref: 'Consent',
        title: 'Purpose Notification & Opt-Out Mechanism',
        description: 'Clear data storage notice and local erasure controls.',
        defaultStatus: 'implemented',
      },
    ],
  },
  {
    id: 'pci',
    code: 'PCI DSS v4.0',
    name: 'Payment Card Industry Data Security Standard',
    region: 'Global (Payment Cards)',
    authority: 'PCI Security Standards Council',
    breachWindow: 'Immediate per card-brand & acquirer rules',
    penaltySummary: 'Fines & loss of card processing privileges',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
    controls: [
      {
        id: 'pci-1',
        ref: 'Req. 3',
        title: 'No Cardholder Data Stored (Out of Scope)',
        description: 'App does not process, store, or transmit payment card PAN/CVV data.',
        defaultStatus: 'na',
      },
      {
        id: 'pci-2',
        ref: 'Req. 6.4',
        title: 'Payment-Page Script Integrity (CSP)',
        description: 'Strict Content Security Policy & nosniff headers enabled.',
        defaultStatus: 'implemented',
      },
    ],
  },
];

interface DsrRequest {
  id: string;
  requester: string;
  type: 'Access' | 'Correction' | 'Erasure' | 'Portability' | 'Grievance';
  framework: string;
  receivedDate: string;
  dueDate: string;
  status: 'open' | 'in-review' | 'completed';
}

interface BreachRecord {
  id: string;
  title: string;
  discoveredAt: string;
  affectedScope: string;
  frameworks: string;
  status: 'investigating' | 'contained' | 'notified' | 'closed';
}

interface PersistedCompliance {
  statuses: Record<string, ComplianceStatus>;
  notes: Record<string, string>;
  dpoName: string;
  dpoEmail: string;
  gpcHonored: boolean;
  dsrRequests: DsrRequest[];
  breaches: BreachRecord[];
}

const COMPLIANCE_STORAGE_KEY = 'agile-privacy-compliance-v1';

function buildDefaultState(): PersistedCompliance {
  const statuses: Record<string, ComplianceStatus> = {};
  for (const fw of FRAMEWORKS) {
    for (const c of fw.controls) {
      statuses[c.id] = c.defaultStatus;
    }
  }
  return {
    statuses,
    notes: {},
    dpoName: ADMIN_NAME,
    dpoEmail: ADMIN_EMAIL,
    gpcHonored: true,
    dsrRequests: [
      {
        id: 'dsr-1',
        requester: 'Internal Audit Test',
        type: 'Portability',
        framework: 'DPDP 2023 / GDPR',
        receivedDate: '2026-12-20',
        dueDate: '2027-01-19',
        status: 'completed',
      },
    ],
    breaches: [],
  };
}

function loadCompliance(): PersistedCompliance {
  const def = buildDefaultState();
  try {
    const parsed = safeJsonParse<Partial<PersistedCompliance> | null>(
      localStorage.getItem(COMPLIANCE_STORAGE_KEY),
      null
    );
    if (!parsed || typeof parsed !== 'object') return def;
    return {
      statuses: { ...def.statuses, ...(parsed.statuses ?? {}) },
      notes: parsed.notes ?? {},
      dpoName: parsed.dpoName || ADMIN_NAME,
      dpoEmail: parsed.dpoEmail || ADMIN_EMAIL,
      gpcHonored: parsed.gpcHonored ?? true,
      dsrRequests: Array.isArray(parsed.dsrRequests)
        ? parsed.dsrRequests
        : def.dsrRequests,
      breaches: Array.isArray(parsed.breaches) ? parsed.breaches : [],
    };
  } catch {
    return def;
  }
}

export const PrivacyComplianceView: React.FC<{
  project: ProjectState;
  onNotify?: (msg: string) => void;
}> = ({ project, onNotify }) => {
  const [state, setState] = useState<PersistedCompliance>(loadCompliance);
  const [hubTab, setHubTab] = useState<HubTab>('frameworks');
  const [selectedFwId, setSelectedFwId] = useState<string>('dpdp');
  const [eraseStep, setEraseStep] = useState<0 | 1>(0);

  // DSR form
  const [dsrRequester, setDsrRequester] = useState('');
  const [dsrType, setDsrType] = useState<DsrRequest['type']>('Access');
  const [dsrFramework, setDsrFramework] = useState('DPDP 2023');

  // Breach form
  const [breachTitle, setBreachTitle] = useState('');
  const [breachScope, setBreachScope] = useState('');
  const [breachFw, setBreachFw] = useState('DPDP 2023 / GDPR (72h)');

  useEffect(() => {
    try {
      localStorage.setItem(COMPLIANCE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const frameworkStats = useMemo(() => {
    return FRAMEWORKS.map((fw) => {
      const applicable = fw.controls.filter(
        (c) => (state.statuses[c.id] ?? c.defaultStatus) !== 'na'
      );
      const done = applicable.filter(
        (c) => (state.statuses[c.id] ?? c.defaultStatus) === 'implemented'
      ).length;
      const pct =
        applicable.length > 0 ? Math.round((done / applicable.length) * 100) : 100;
      return { id: fw.id, done, total: applicable.length, pct };
    });
  }, [state.statuses]);

  const overallStats = useMemo(() => {
    const done = frameworkStats.reduce((s, x) => s + x.done, 0);
    const total = frameworkStats.reduce((s, x) => s + x.total, 0);
    return {
      done,
      total,
      pct: total > 0 ? Math.round((done / total) * 100) : 100,
    };
  }, [frameworkStats]);

  const storageInventory = useMemo(() => {
    const items: { store: string; key: string; bytes: number }[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const val = localStorage.getItem(k) ?? '';
        items.push({ store: 'localStorage', key: k, bytes: k.length + val.length });
      }
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (!k) continue;
        const val = sessionStorage.getItem(k) ?? '';
        items.push({ store: 'sessionStorage', key: k, bytes: k.length + val.length });
      }
    } catch {
      // ignore
    }
    return items.sort((a, b) => b.bytes - a.bytes);
  }, [hubTab, eraseStep]);

  const activeFw = FRAMEWORKS.find((f) => f.id === selectedFwId) ?? FRAMEWORKS[0];
  const gpcDetected =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl);

  const exportComplianceCsv = () => {
    const header = [
      'Framework',
      'Region',
      'Control Ref',
      'Control Title',
      'Status',
      'Evidence Note',
    ].join(',');
    const rows: string[] = [];
    for (const fw of FRAMEWORKS) {
      for (const c of fw.controls) {
        rows.push(
          [
            fw.code,
            fw.region,
            c.ref,
            c.title,
            state.statuses[c.id] ?? c.defaultStatus,
            state.notes[c.id] ?? '',
          ]
            .map(neutralizeCsvCell)
            .join(',')
        );
      }
    }
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(project.repoName, 'project')}-privacy-compliance-matrix.csv`;
    a.click();
    URL.revokeObjectURL(url);
    appendAuditEvent({
      category: 'export',
      action: 'compliance_csv_exported',
      actor: project.displayName,
      detail: 'Exported DPDP & International Privacy Compliance Matrix CSV.',
    });
    onNotify?.('Exported Compliance Matrix CSV');
  };

  const exportAllPersonalData = () => {
    const dump: Record<string, string | null> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) dump[k] = localStorage.getItem(k);
      }
    } catch {
      // ignore
    }
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            rightsBasis: 'DPDP Act 2023 Sec. 11 / GDPR Art. 20 / CCPA Right to Know',
            dpoContact: `${state.dpoName} <${state.dpoEmail}>`,
            storageData: dump,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(project.repoName, 'project')}-my-data-portability.json`;
    a.click();
    URL.revokeObjectURL(url);
    appendAuditEvent({
      category: 'security',
      action: 'data_portability_exported',
      actor: project.displayName,
      detail: 'Exported portable JSON archive of all browser-local user data.',
    });
    onNotify?.('Exported your complete local data archive');
  };

  const executeErasure = () => {
    try {
      localStorage.removeItem(COMPLIANCE_STORAGE_KEY);
      sessionStorage.clear();
    } catch {
      // ignore
    }
    setState(buildDefaultState());
    setEraseStep(0);
    appendAuditEvent({
      category: 'security',
      action: 'privacy_erasure_executed',
      actor: project.displayName,
      detail: 'Cleared compliance preferences and active session tokens.',
      severity: 'warning',
    });
    onNotify?.('Cleared compliance preferences & locked session');
  };

  const addDsr = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanReq = sanitizePlainText(dsrRequester.trim(), 100);
    if (!cleanReq) return;
    const now = new Date();
    const slaDays = dsrFramework.includes('CCPA') ? 45 : 30;
    const due = new Date(now.getTime() + slaDays * 86400000);
    const item: DsrRequest = {
      id: `dsr-${Date.now()}`,
      requester: cleanReq,
      type: dsrType,
      framework: dsrFramework,
      receivedDate: now.toISOString().slice(0, 10),
      dueDate: due.toISOString().slice(0, 10),
      status: 'open',
    };
    setState((prev) => ({
      ...prev,
      dsrRequests: [item, ...prev.dsrRequests],
    }));
    setDsrRequester('');
    appendAuditEvent({
      category: 'security',
      action: 'dsr_logged',
      actor: project.displayName,
      detail: `Logged ${dsrType} request (${dsrFramework}) due ${item.dueDate}.`,
    });
    onNotify?.(`Logged ${dsrType} request`);
  };

  const addBreach = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(breachTitle.trim(), 140);
    if (!cleanTitle) return;
    const item: BreachRecord = {
      id: `br-${Date.now()}`,
      title: cleanTitle,
      discoveredAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      affectedScope:
        sanitizePlainText(breachScope.trim(), 120) || 'Under assessment',
      frameworks: breachFw,
      status: 'investigating',
    };
    setState((prev) => ({ ...prev, breaches: [item, ...prev.breaches] }));
    setBreachTitle('');
    setBreachScope('');
    appendAuditEvent({
      category: 'security',
      action: 'breach_incident_logged',
      actor: project.displayName,
      detail: `Logged incident "${cleanTitle}" (${breachFw}).`,
      severity: 'critical',
    });
    onNotify?.('Logged breach incident in tracker');
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70 p-4">
      <div className="max-w-[1400px] mx-auto space-y-3.5">
        {/* Header */}
        <div className="rounded-xl bg-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/20 border border-orange-400/40 text-orange-200 font-mono text-[10px] font-bold uppercase">
                <Globe2 className="w-3 h-3" />
                DPDP 2023 · GDPR · UK · CCPA · ISO 27001 · SOC 2 · NIST · HIPAA
              </span>
            </div>
            <h1 className="text-lg font-extrabold tracking-tight mt-1 flex items-center gap-2">
              <Scale className="w-5 h-5 text-emerald-400" />
              Privacy &amp; International Security Compliance Hub
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Operational readiness checklists, Data Principal / DSAR tracking, breach response log, and self-service data rights.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="text-right pr-2 border-r border-slate-700">
              <div className="font-mono text-2xl font-extrabold text-emerald-400 leading-none">
                {overallStats.pct}%
              </div>
              <div className="text-[10.5px] text-slate-300 mt-0.5">
                {overallStats.done}/{overallStats.total} applicable controls
              </div>
            </div>
            <button
              type="button"
              onClick={exportComplianceCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              Export Matrix CSV
            </button>
          </div>
        </div>

        {/* Legal Notice */}
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11.5px] text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Readiness Notice:</strong> This hub provides operational checklists, data-inventory visibility, and browser-local privacy controls. Formal certification and statutory compliance require legal counsel review and server-verified infrastructure.
            </span>
          </span>
          <span className="font-mono text-[10.5px] font-semibold text-amber-900">
            DPO / Grievance Officer: {state.dpoName} ({state.dpoEmail})
          </span>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1.5">
          {(
            [
              { id: 'frameworks', label: `Acts & Controls (${FRAMEWORKS.length})`, icon: ShieldCheck },
              { id: 'dsar', label: `DSAR & Grievance (${state.dsrRequests.length})`, icon: UserCheck },
              { id: 'breaches', label: `Breach Log (${state.breaches.length})`, icon: FileWarning },
              { id: 'privacy-rights', label: 'My Data Rights & Storage', icon: Database },
            ] as { id: HubTab; label: string; icon: React.FC<{ className?: string }> }[]
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  hubTab === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: Frameworks & Checklists */}
        {hubTab === 'frameworks' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Framework selector rail */}
            <div className="lg:col-span-4 space-y-2">
              {FRAMEWORKS.map((fw) => {
                const st = frameworkStats.find((x) => x.id === fw.id)!;
                const active = fw.id === activeFw.id;
                return (
                  <button
                    key={fw.id}
                    type="button"
                    onClick={() => setSelectedFwId(fw.id)}
                    className={`w-full text-left rounded-xl border p-3 transition-all ${
                      active
                        ? 'bg-white border-slate-900 ring-1 ring-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${fw.badgeColor}`}
                      >
                        {fw.code}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {st.pct}%
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-1.5 leading-snug">
                      {fw.name}
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                      {fw.region} · {st.done}/{st.total} ready
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full ${
                          st.pct >= 80
                            ? 'bg-emerald-500'
                            : st.pct >= 50
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                        style={{ width: `${st.pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Framework Detail */}
            <div className="lg:col-span-8 space-y-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10.5px] font-bold ${activeFw.badgeColor}`}
                      >
                        {activeFw.code}
                      </span>
                      <span className="text-xs text-slate-500">{activeFw.region}</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-1">
                      {activeFw.name}
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <div className="font-bold text-slate-500 uppercase text-[9.5px]">
                      Supervisory Authority
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {activeFw.authority}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <div className="font-bold text-slate-500 uppercase text-[9.5px]">
                      Breach Notification
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {activeFw.breachWindow}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                    <div className="font-bold text-slate-500 uppercase text-[9.5px]">
                      Penalty / Exposure
                    </div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {activeFw.penaltySummary}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  {activeFw.controls.map((ctrl) => {
                    const status = state.statuses[ctrl.id] ?? ctrl.defaultStatus;
                    return (
                      <div
                        key={ctrl.id}
                        className="rounded-lg border border-slate-200 p-3 space-y-2 hover:bg-slate-50/50"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                                {ctrl.ref}
                              </span>
                              <span className="text-xs font-bold text-slate-900">
                                {ctrl.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5">
                              {ctrl.description}
                            </p>
                          </div>
                          <select
                            value={status}
                            onChange={(e) => {
                              const next = e.target.value as ComplianceStatus;
                              setState((prev) => ({
                                ...prev,
                                statuses: { ...prev.statuses, [ctrl.id]: next },
                              }));
                              appendAuditEvent({
                                category: 'security',
                                action: 'compliance_control_updated',
                                actor: project.displayName,
                                detail: `${activeFw.code} ${ctrl.ref} set to ${next}.`,
                              });
                            }}
                            aria-label={`Status for ${ctrl.title}`}
                            className={`px-2 py-1 rounded-md border text-[11px] font-semibold ${
                              status === 'implemented'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : status === 'in-progress'
                                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                                  : status === 'planned'
                                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                                    : 'bg-slate-100 border-slate-300 text-slate-600'
                            }`}
                          >
                            <option value="implemented">Implemented</option>
                            <option value="in-progress">In Progress</option>
                            <option value="planned">Planned</option>
                            <option value="na">N/A</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          value={state.notes[ctrl.id] ?? ''}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              notes: {
                                ...prev.notes,
                                [ctrl.id]: sanitizePlainText(e.target.value, 240),
                              },
                            }))
                          }
                          placeholder="Add implementation evidence, owner, or audit link note..."
                          className="w-full px-2.5 py-1 text-[11px] border border-slate-200 rounded bg-white text-slate-700"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DSR & Grievance Register */}
        {hubTab === 'dsar' && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Data Principal / Subject Request &amp; Grievance Redressal Register
              </h2>
              <p className="text-[11px] text-slate-500">
                Tracks DPDP 2023 (Access/Correction/Erasure/Grievance), GDPR (30-day DSAR), UK GDPR, and CCPA (45-day) requests.
              </p>
            </div>

            <form
              onSubmit={addDsr}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center gap-2 text-xs"
            >
              <input
                type="text"
                required
                value={dsrRequester}
                onChange={(e) => setDsrRequester(e.target.value)}
                placeholder="Requester name or reference ID..."
                className="flex-1 min-w-[200px] px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
              <select
                value={dsrType}
                onChange={(e) => setDsrType(e.target.value as DsrRequest['type'])}
                className="px-2 py-1.5 border border-slate-300 rounded bg-white"
              >
                <option value="Access">Access</option>
                <option value="Correction">Correction</option>
                <option value="Erasure">Erasure</option>
                <option value="Portability">Portability</option>
                <option value="Grievance">Grievance</option>
              </select>
              <select
                value={dsrFramework}
                onChange={(e) => setDsrFramework(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded bg-white"
              >
                <option value="DPDP 2023">DPDP 2023 (30d)</option>
                <option value="GDPR">GDPR (30d)</option>
                <option value="UK GDPR">UK GDPR (30d)</option>
                <option value="CCPA / CPRA">CCPA / CPRA (45d)</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-900 text-white font-semibold hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Request
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Requester / Ref</th>
                    <th className="px-3 py-2 font-semibold">Right Type</th>
                    <th className="px-3 py-2 font-semibold">Framework</th>
                    <th className="px-3 py-2 font-semibold">Received</th>
                    <th className="px-3 py-2 font-semibold">Statutory Due</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.dsrRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {req.requester}
                      </td>
                      <td className="px-3 py-2 text-slate-700">{req.type}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                        {req.framework}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                        {req.receivedDate}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] font-semibold text-slate-800">
                        {req.dueDate}
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={req.status}
                          onChange={(e) =>
                            setState((prev) => ({
                              ...prev,
                              dsrRequests: prev.dsrRequests.map((x) =>
                                x.id === req.id
                                  ? { ...x, status: e.target.value as DsrRequest['status'] }
                                  : x
                              ),
                            }))
                          }
                          className="px-2 py-0.5 border border-slate-300 rounded text-[11px] font-semibold bg-white"
                        >
                          <option value="open">Open</option>
                          <option value="in-review">In Review</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              dsrRequests: prev.dsrRequests.filter(
                                (x) => x.id !== req.id
                              ),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-600"
                          aria-label="Delete request"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: Breach Notification Log */}
        {hubTab === 'breaches' && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Personal Data Breach Notification Tracker
              </h2>
              <p className="text-[11px] text-slate-500">
                Statutory timelines: <strong>DPDP 2023</strong> (prompt to DPBI &amp; users), <strong>GDPR / UK GDPR</strong> (72 hours), <strong>Singapore PDPA</strong> (3 days), <strong>HIPAA</strong> (60 days).
              </p>
            </div>

            <form
              onSubmit={addBreach}
              className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 flex flex-wrap items-center gap-2 text-xs"
            >
              <input
                type="text"
                required
                value={breachTitle}
                onChange={(e) => setBreachTitle(e.target.value)}
                placeholder="Incident summary..."
                className="flex-1 min-w-[200px] px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
              <input
                type="text"
                value={breachScope}
                onChange={(e) => setBreachScope(e.target.value)}
                placeholder="Affected data / records"
                className="w-48 px-2.5 py-1.5 border border-slate-300 rounded bg-white"
              />
              <input
                type="text"
                value={breachFw}
                onChange={(e) => setBreachFw(e.target.value)}
                className="w-48 px-2.5 py-1.5 border border-slate-300 rounded bg-white font-mono text-[11px]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-800 text-white font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Incident
              </button>
            </form>

            {state.breaches.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-6 text-center text-xs text-emerald-900 space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                <div className="font-bold">Zero active personal data breaches logged</div>
                <div className="text-[11px] text-emerald-800">
                  Any security incident logged above will automatically record an entry in the tamper-evident Audit Log.
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {state.breaches.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{b.title}</div>
                      <div className="text-[11px] text-slate-500">
                        Discovered: <span className="font-mono">{b.discoveredAt}</span> · Scope: {b.affectedScope} · Acts: {b.frameworks}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={b.status}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            breaches: prev.breaches.map((x) =>
                              x.id === b.id
                                ? { ...x, status: e.target.value as BreachRecord['status'] }
                                : x
                            ),
                          }))
                        }
                        className="px-2 py-1 border border-slate-300 rounded text-[11px] font-semibold bg-white"
                      >
                        <option value="investigating">Investigating</option>
                        <option value="contained">Contained</option>
                        <option value="notified">Authority Notified</option>
                        <option value="closed">Closed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            breaches: prev.breaches.filter((x) => x.id !== b.id),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-600"
                        aria-label="Delete breach entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: Data Principal Rights & Browser Storage Transparency */}
        {hubTab === 'privacy-rights' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 space-y-3">
              <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Data Protection &amp; Grievance Officer
                </h2>
                <div className="space-y-2 text-xs">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
                      Officer Name
                    </label>
                    <input
                      type="text"
                      value={state.dpoName ?? ''}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          dpoName: sanitizePlainText(e.target.value, 80),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-slate-600 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={state.dpoEmail ?? ''}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          dpoEmail: sanitizePlainText(e.target.value, 100),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                    />
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] flex items-center justify-between">
                    <span>Global Privacy Control (GPC)</span>
                    <span className="font-mono font-bold text-emerald-700">
                      {gpcDetected ? 'Detected & Honored' : 'Honored (No Trackers)'}
                    </span>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  Self-Service Rights (DPDP / GDPR / CCPA)
                </h2>
                <p className="text-[11px] text-slate-600">
                  All workspace records stay strictly inside your browser storage with zero third-party analytics or ad tracking.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={exportAllPersonalData}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export My Data (JSON)
                  </button>
                  {eraseStep === 0 ? (
                    <button
                      type="button"
                      onClick={() => setEraseStep(1)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear Compliance &amp; Session
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={executeErasure}
                        className="px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
                      >
                        Confirm Erasure
                      </button>
                      <button
                        type="button"
                        onClick={() => setEraseStep(0)}
                        className="px-2 py-1.5 text-xs text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>

            <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900">
                  Live Browser Storage Inventory ({storageInventory.length} keys)
                </h2>
                <span className="font-mono text-[11px] text-slate-500">
                  {(
                    storageInventory.reduce((s, x) => s + x.bytes, 0) / 1024
                  ).toFixed(1)}{' '}
                  KB total
                </span>
              </div>
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Storage</th>
                      <th className="px-3 py-2 font-semibold">Key</th>
                      <th className="px-3 py-2 font-semibold text-right">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {storageInventory.map((item) => (
                      <tr key={`${item.store}-${item.key}`} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 text-slate-500">{item.store}</td>
                        <td className="px-3 py-1.5 text-slate-900">{item.key}</td>
                        <td className="px-3 py-1.5 text-right text-slate-600">
                          {(item.bytes / 1024).toFixed(2)} KB
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
