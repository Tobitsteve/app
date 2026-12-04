"use client";

import { useMemo, useRef } from "react";
import { cn } from "@/lib/utils";

export type TimelineTask = {
  id: string;
  title: string;
  status: string;
  progress: number;
  due_date: string | null;
  start_date?: string | null;
  priority?: string;
  assignee?: string | null;
  project?: string | null;
};

// Palette de la route : du bleu sarcelle au bordeaux, comme sur l'infographie de référence
const PALETTE = ["#0f6e7a", "#1fb3b8", "#6fa33a", "#f5a02a", "#e8452c", "#8a1a2e"];

const STATUS: Record<string, { label: string; color: string }> = {
  todo: { label: "À faire", color: "#64748b" },
  in_progress: { label: "En cours", color: "#2b6cd6" },
  blocked: { label: "Bloqué", color: "#dc2626" },
  done: { label: "Terminé", color: "#059669" },
  cancelled: { label: "Annulé", color: "#94a3b8" },
};

const MONTHS = ["JAN", "FÉV", "MAR", "AVR", "MAI", "JUIN", "JUIL", "AOÛT", "SEPT", "OCT", "NOV", "DÉC"];

function wrap(text: string, max: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/.{0,2}$/, "") + "…";
    return cut;
  }
  return lines;
}

function StatusIcon({ status, color }: { status: string; color: string }) {
  const p = { fill: "none", stroke: color, strokeWidth: 4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (status) {
    case "done":
      return <path d="M-12 1 L-3 10 L13 -9" {...p} />;
    case "blocked":
      return (<g {...p}><path d="M0 -13 V3" /><circle cx="0" cy="12" r="1.5" fill={color} /></g>);
    case "in_progress":
      return (<g {...p}><circle cx="0" cy="0" r="13" /><path d="M0 -7 V0 L7 4" /></g>);
    case "cancelled":
      return <path d="M-9 -9 L9 9 M9 -9 L-9 9" {...p} />;
    default:
      return <circle cx="0" cy="0" r="9" {...p} />;
  }
}

/**
 * Graphe d'évolution des tâches : une route sinueuse, un jalon par tâche.
 * - Cercle sur la route : échéance (anneau = avancement en %).
 * - Pastille reliée : état (✓ terminé, ⏱ en cours, ! bloqué, ○ à faire).
 * - Texte : titre, état, avancement et responsable.
 */
export function TaskTimeline({ tasks, className }: { tasks: TimelineTask[]; className?: string }) {
  const scroller = useRef<HTMLDivElement>(null);

  const sorted = useMemo(
    () =>
      [...tasks].sort((a, b) => {
        const da = a.due_date ?? "9999-12-31";
        const db = b.due_date ?? "9999-12-31";
        return da === db ? a.title.localeCompare(b.title) : da.localeCompare(db);
      }),
    [tasks]
  );

  if (sorted.length === 0) return null;

  const DX = 210;
  const PAD = 120;
  const W = PAD * 2 + (sorted.length - 1) * DX;
  const H = 500;
  const MID = 250;
  const OFF = 66;
  const R = 46;

  const pts = sorted.map((t, i) => ({ t, x: PAD + i * DX, y: i % 2 === 0 ? MID + OFF : MID - OFF, down: i % 2 === 0, color: PALETTE[i % PALETTE.length] }));
  const path = pts
    .map((p, i) => {
      if (i === 0) return `M ${p.x - 70} ${p.y + 20} C ${p.x - 70} ${p.y + 4}, ${p.x - 36} ${p.y}, ${p.x} ${p.y}`;
      const q = pts[i - 1];
      const mx = (q.x + p.x) / 2;
      return `C ${mx} ${q.y}, ${mx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");
  const last = pts[pts.length - 1];
  const tail = ` C ${last.x + 36} ${last.y}, ${last.x + 70} ${last.y + 4}, ${last.x + 70} ${last.y + 20}`;

  return (
    <div className={cn("rounded-2xl border bg-card", className)}>
      <div ref={scroller} className="overflow-x-auto overscroll-x-contain px-2 pb-2 [-webkit-overflow-scrolling:touch]" tabIndex={0} aria-label="Graphe d'évolution des tâches (faites défiler horizontalement)">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Évolution de ${sorted.length} tâche(s)`} className="mx-auto block max-w-none">
          <defs>
            <linearGradient id="tl-grad" gradientUnits="userSpaceOnUse" x1={PAD - 70} y1="0" x2={W - PAD + 70} y2="0">
              {PALETTE.map((c, i) => (
                <stop key={c} offset={`${(i / (PALETTE.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </linearGradient>
            <filter id="tl-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0f1a30" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* Route */}
          <path d={path + tail} fill="none" stroke="url(#tl-grad)" strokeWidth="22" strokeLinecap="round" opacity="0.95" />
          <circle cx={pts[0].x - 70} cy={pts[0].y + 20} r="14" fill="#d4d4d8" filter="url(#tl-shadow)" />
          <circle cx={last.x + 70} cy={last.y + 20} r="14" fill="#d4d4d8" filter="url(#tl-shadow)" />

          {pts.map(({ t, x, y, down, color }) => {
            const st = STATUS[t.status] ?? STATUS.todo;
            const prog = Math.max(0, Math.min(100, Math.round(t.progress ?? 0)));
            const circ = 2 * Math.PI * (R + 9);
            const d = t.due_date ? new Date(t.due_date + "T00:00:00") : null;
            const satY = down ? y - 138 : y + 138;
            const titleLines = wrap(t.title, 20, 2);
            const meta = [`${prog} %`, t.assignee, t.project].filter(Boolean).join(" · ");
            const lines = titleLines.length + 2;
            const firstY = down ? y + R + 44 : y - R - 22 - (lines - 1) * 18;
            return (
              <g key={t.id}>
                {/* tige vers la pastille d'état */}
                <line x1={x} y1={down ? y - R - 4 : y + R + 4} x2={x} y2={down ? satY + 40 : satY - 40} stroke={color} strokeWidth="4" />
                <g transform={`translate(${x} ${satY})`} filter="url(#tl-shadow)">
                  <circle r="40" fill="#fff" stroke={color} strokeWidth="6" />
                  <StatusIcon status={t.status} color={st.color} />
                </g>

                {/* jalon sur la route */}
                <g transform={`translate(${x} ${y})`}>
                  <circle r={R + 9} fill="none" stroke="#e2e8f0" strokeWidth="6" />
                  <circle r={R + 9} fill="none" stroke="#fff" strokeWidth="6" strokeDasharray={`${(circ * prog) / 100} ${circ}`} strokeLinecap="round" transform="rotate(-90)" opacity="0" />
                  <circle r={R + 9} fill="none" stroke={color} strokeWidth="6" strokeDasharray={`${(circ * prog) / 100} ${circ}`} strokeLinecap="round" transform="rotate(-90)" />
                  <circle r={R} fill={color} stroke="#fff" strokeWidth="8" filter="url(#tl-shadow)" />
                  <text y="-12" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="600" opacity="0.9">ÉCHÉANCE</text>
                  <text y="14" textAnchor="middle" fill="#fff" fontSize={d ? 20 : 15} fontWeight="800">
                    {d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : "SANS DATE"}
                  </text>
                  {d && <text y="30" textAnchor="middle" fill="#fff" fontSize="11" opacity="0.85">{d.getFullYear()}</text>}
                </g>

                {/* texte */}
                <g textAnchor="middle">
                  {titleLines.map((l, k) => (
                    <text key={k} x={x} y={firstY + k * 18} fill={color} fontSize="15" fontWeight="800" letterSpacing="0.3">{l.toUpperCase()}</text>
                  ))}
                  <text x={x} y={firstY + titleLines.length * 18} fill={st.color} fontSize="13" fontWeight="700">{st.label}</text>
                  <text x={x} y={firstY + (titleLines.length + 1) * 18} fill="#5b6779" fontSize="12">{meta.length > 30 ? meta.slice(0, 29) + "…" : meta}</text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="px-4 pb-3 text-center text-xs text-muted-foreground md:hidden">Faites glisser pour parcourir le graphe →</p>
      <ul className="sr-only">
        {sorted.map((t) => (
          <li key={t.id}>{t.title} — {(STATUS[t.status] ?? STATUS.todo).label}, {t.progress} %{t.due_date ? `, échéance ${t.due_date}` : ""}</li>
        ))}
      </ul>
    </div>
  );
}
