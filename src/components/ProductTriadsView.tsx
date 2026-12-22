import React, { useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { ProjectState } from '../types/agile';

interface ProductTriadsViewProps {
  project: ProjectState;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

type TriadId = 'all' | 'make' | 'sell' | 'operate';

interface TriadRow {
  triad: 'Make' | 'Sell' | 'Operate';
  triadId: Exclude<TriadId, 'all'>;
  who: string;
  focus: string;
}

const TRIAD_ROWS: TriadRow[] = [
  {
    triad: 'Make',
    triadId: 'make',
    who: 'Product Management',
    focus:
      'Understand the market, targeted customer personas, and good product design principles',
  },
  {
    triad: 'Make',
    triadId: 'make',
    who: 'Design',
    focus:
      'Define the value proposition, product goals, and minimum viable product',
  },
  {
    triad: 'Make',
    triadId: 'make',
    who: 'Development',
    focus:
      'Develop the product using sound, sustainable engineering practices',
  },
  {
    triad: 'Sell',
    triadId: 'sell',
    who: 'Product Management',
    focus: "Understand the product's competitive landscape and market evolutions",
  },
  {
    triad: 'Sell',
    triadId: 'sell',
    who: 'Design',
    focus:
      "Create messaging that highlights the product's value propositions to each customer segment",
  },
  {
    triad: 'Sell',
    triadId: 'sell',
    who: 'Marketing',
    focus:
      'Build collateral to support the product launch: web pages, announcement emails, blogs, videos, etc.',
  },
  {
    triad: 'Operate',
    triadId: 'operate',
    who: 'Product Management',
    focus: 'Release software to customers with a regular cadence',
  },
  {
    triad: 'Operate',
    triadId: 'operate',
    who: 'Development',
    focus: 'Respond to customer issues',
  },
  {
    triad: 'Operate',
    triadId: 'operate',
    who: 'Support & Ops',
    focus:
      'Relay customer feedback to the make triad (Dev, PM, Design) as input for future product development',
  },
];

const TRIAD_BADGE_STYLES: Record<Exclude<TriadId, 'all'>, string> = {
  make: 'bg-blue-50 text-blue-800 border-blue-200',
  sell: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  operate: 'bg-violet-50 text-violet-800 border-violet-200',
};

export const ProductTriadsView: React.FC<ProductTriadsViewProps> = ({
  project,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [activeTriad, setActiveTriad] = useState<TriadId>('all');

  const visibleRows =
    activeTriad === 'all'
      ? TRIAD_ROWS
      : TRIAD_ROWS.filter((r) => r.triadId === activeTriad);

  const toggleTriad = (id: Exclude<TriadId, 'all'>) => {
    setActiveTriad((curr) => (curr === id ? 'all' : id));
  };

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="max-w-5xl mx-auto px-6 py-6 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Product Triads — Make, Sell &amp; Operate
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Cross-functional ownership model for {project.repoName}. Click any
              triangle below to highlight its roles and focus areas.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleScreenshotMode}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            {screenshotMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Clean View
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Clean View
              </>
            )}
          </button>
        </div>

        {/* Interconnected 3-Triangle Triad Diagram (Matching Reference Image) */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col items-center">
          <svg
            viewBox="0 0 760 280"
            className="w-full max-w-[700px] h-auto select-none"
            aria-label="Product Triads diagram showing Operate, Make, and Sell triangles connecting Support and Ops, Dev, PM, Design, and Marketing"
          >
            {/* Interactive Triangle Fills */}
            {/* Left: Operate (Support & Ops, Dev, PM) */}
            <polygon
              points="76,192 232,74 388,192"
              onClick={() => toggleTriad('operate')}
              className="cursor-pointer transition-opacity"
              fill={
                activeTriad === 'operate'
                  ? 'rgba(0, 82, 204, 0.12)'
                  : activeTriad === 'all'
                    ? 'transparent'
                    : 'rgba(248, 250, 252, 0.55)'
              }
            />
            {/* Center: Make (Dev, Design, PM) */}
            <polygon
              points="232,74 528,74 388,192"
              onClick={() => toggleTriad('make')}
              className="cursor-pointer transition-opacity"
              fill={
                activeTriad === 'make'
                  ? 'rgba(0, 82, 204, 0.12)'
                  : activeTriad === 'all'
                    ? 'transparent'
                    : 'rgba(248, 250, 252, 0.55)'
              }
            />
            {/* Right: Sell (PM, Design, Marketing) */}
            <polygon
              points="388,192 528,74 684,192"
              onClick={() => toggleTriad('sell')}
              className="cursor-pointer transition-opacity"
              fill={
                activeTriad === 'sell'
                  ? 'rgba(0, 82, 204, 0.12)'
                  : activeTriad === 'all'
                    ? 'transparent'
                    : 'rgba(248, 250, 252, 0.55)'
              }
            />

            {/* Crisp Cobalt Connecting Edges matching reference */}
            <g stroke="#0052CC" strokeWidth="4.5" strokeLinecap="round">
              {/* Top edge: Dev — Design */}
              <line x1="232" y1="74" x2="528" y2="74" />
              {/* Bottom edge: Support & Ops — PM — Marketing */}
              <line x1="76" y1="192" x2="684" y2="192" />
              {/* Diagonals */}
              <line x1="76" y1="192" x2="232" y2="74" />
              <line x1="232" y1="74" x2="388" y2="192" />
              <line x1="388" y1="192" x2="528" y2="74" />
              <line x1="528" y1="74" x2="684" y2="192" />
            </g>

            {/* 5 Cobalt Nodes */}
            {[
              { cx: 76, cy: 192, label: 'Support' },
              { cx: 232, cy: 74, label: 'Dev' },
              { cx: 388, cy: 192, label: 'PM' },
              { cx: 528, cy: 74, label: 'Design' },
              { cx: 684, cy: 192, label: 'Marketing' },
            ].map((node) => (
              <circle
                key={node.label}
                cx={node.cx}
                cy={node.cy}
                r="13"
                fill="#0052CC"
              />
            ))}

            {/* Triangle Labels */}
            <text
              x="232"
              y="162"
              textAnchor="middle"
              fontSize="26"
              fontWeight="700"
              fill={activeTriad === 'operate' ? '#0052CC' : '#0F172A'}
              className="cursor-pointer"
              onClick={() => toggleTriad('operate')}
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Operate
            </text>
            <text
              x="382"
              y="128"
              textAnchor="middle"
              fontSize="26"
              fontWeight="700"
              fill={activeTriad === 'make' ? '#0052CC' : '#0F172A'}
              className="cursor-pointer"
              onClick={() => toggleTriad('make')}
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Make
            </text>
            <text
              x="534"
              y="162"
              textAnchor="middle"
              fontSize="26"
              fontWeight="700"
              fill={activeTriad === 'sell' ? '#0052CC' : '#0F172A'}
              className="cursor-pointer"
              onClick={() => toggleTriad('sell')}
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Sell
            </text>

            {/* Node Labels */}
            <text
              x="232"
              y="44"
              textAnchor="middle"
              fontSize="20"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Dev
            </text>
            <text
              x="528"
              y="44"
              textAnchor="middle"
              fontSize="20"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Design
            </text>
            <text
              x="76"
              y="234"
              textAnchor="middle"
              fontSize="19"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Support
            </text>
            <text
              x="76"
              y="258"
              textAnchor="middle"
              fontSize="19"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              &amp; Ops
            </text>
            <text
              x="388"
              y="238"
              textAnchor="middle"
              fontSize="20"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              PM
            </text>
            <text
              x="684"
              y="238"
              textAnchor="middle"
              fontSize="20"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              Marketing
            </text>
          </svg>

          {/* Filter Pills */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: 'all', label: 'All Triads (9)' },
                { id: 'make', label: 'Make (3)' },
                { id: 'sell', label: 'Sell (3)' },
                { id: 'operate', label: 'Operate (3)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveTriad(opt.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  activeTriad === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Triad / Who / Focus Table */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  <th className="px-5 py-3 w-36">Triad</th>
                  <th className="px-5 py-3 w-52">Who</th>
                  <th className="px-5 py-3">Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px]">
                {visibleRows.map((row, idx) => (
                  <tr
                    key={`${row.triad}-${row.who}-${idx}`}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-5 py-3.5 align-top">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-md text-xs font-semibold border ${TRIAD_BADGE_STYLES[row.triadId]}`}
                      >
                        {row.triad}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 align-top font-semibold text-slate-900">
                      {row.who}
                    </td>
                    <td className="px-5 py-3.5 align-top text-slate-600 leading-relaxed">
                      {row.focus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
