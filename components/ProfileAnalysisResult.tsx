"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { FinalAnalysis, DimensionLevel } from "@/lib/agents/types";

interface Props { analysis: FinalAnalysis }

// ─── Color config ────────────────────────────────────────────────────────────
const DIM_ICONS: Record<string, string> = {
  academic: "🎓", language: "🗣️", experience: "💼", research: "🔬",
  extracurricular: "🏅", programFit: "🎯", financial: "💰", certifications: "📜",
};

const LEVEL_CFG: Record<DimensionLevel, {
  bar: string; badge: string; text: string; dot: string; ring: string; label: string;
}> = {
  strong:  { bar:"bg-emerald-500", badge:"bg-emerald-50 text-emerald-700 border-emerald-200", text:"text-emerald-700", dot:"bg-emerald-400", ring:"ring-emerald-300", label:"Xuất sắc"      },
  good:    { bar:"bg-sky-500",     badge:"bg-sky-50 text-sky-700 border-sky-200",             text:"text-sky-700",    dot:"bg-sky-400",     ring:"ring-sky-300",     label:"Tốt"            },
  moderate:{ bar:"bg-amber-400",   badge:"bg-amber-50 text-amber-700 border-amber-200",       text:"text-amber-700",  dot:"bg-amber-400",   ring:"ring-amber-300",   label:"Đạt yêu cầu"   },
  weak:    { bar:"bg-red-400",     badge:"bg-red-50 text-red-600 border-red-200",             text:"text-red-600",    dot:"bg-red-400",     ring:"ring-red-300",     label:"Cần cải thiện" },
  unknown: { bar:"bg-slate-200",   badge:"bg-slate-50 text-slate-400 border-slate-200",       text:"text-slate-400",  dot:"bg-slate-300",   ring:"ring-slate-200",   label:"Chưa đánh giá" },
};

const INSIGHT_DOT: Record<string, string> = {
  risk:"bg-red-400", warning:"bg-amber-400", opportunity:"bg-sky-400", advantage:"bg-emerald-400",
};
const INSIGHT_RAIL: Record<string, string> = {
  risk:"bg-red-300", warning:"bg-amber-300", opportunity:"bg-sky-300", advantage:"bg-emerald-300",
};
const INSIGHT_GLOW: Record<string, string> = {
  risk:"hover:shadow-red-100", warning:"hover:shadow-amber-100", opportunity:"hover:shadow-sky-100", advantage:"hover:shadow-emerald-100",
};

const SECTIONS = [
  { id:"verdict",    label:"Tổng quan"  },
  { id:"snapshot",   label:"Snapshot"   },
  { id:"dimensions", label:"8 Tiêu chí" },
  { id:"insights",   label:"AI Insight"  },
];

// ─── Score ring SVG ──────────────────────────────────────────────────────────
function ScoreRing({ score, size = 88 }: { score: number; size?: number }) {
  const r = size * 0.38;
  const C = 2 * Math.PI * r;
  const offset = C * (1 - Math.min(score, 100) / 100);
  const strokeColor =
    score >= 72 ? "#10b981" :
    score >= 50 ? "#38bdf8" :
    score >= 30 ? "#fbbf24" : "#f87171";
  const sw = size * 0.10;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`Score ${score}`}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={sw} />
      <circle
        cx={size/2} cy={size/2} r={r} fill="none"
        stroke={strokeColor} strokeWidth={sw}
        strokeLinecap="round"
        strokeDasharray={`${C} ${C}`}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size/2} ${size/2})`}
        style={{ transition: "stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)" }}
      />
      <text x={size/2} y={size/2 - 3} textAnchor="middle" dominantBaseline="middle"
        fontSize={size * 0.24} fontWeight="700" fill="#0f172a"
        fontFamily="'JetBrains Mono', ui-monospace, monospace">
        {score}
      </text>
      <text x={size/2} y={size/2 + size * 0.19} textAnchor="middle" dominantBaseline="middle"
        fontSize={size * 0.105} fill="#94a3b8" fontFamily="Inter, system-ui, sans-serif">
        /100
      </text>
    </svg>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function ProfileAnalysisResult({ analysis }: Props) {
  const { dimensions, readiness, insights, missingInfo } = analysis;

  // Composite score — average of non-unknown dimensions
  const scored = dimensions.filter(d => d.level !== "unknown");
  const composite = scored.length > 0
    ? Math.round(scored.reduce((s, d) => s + d.score, 0) / scored.length)
    : 0;

  // Distribution counts
  const counts: Record<DimensionLevel, number> = {
    strong: 0, good: 0, moderate: 0, weak: 0, unknown: 0,
  };
  dimensions.forEach(d => counts[d.level]++);
  const total = dimensions.length || 1;

  const verdictLabel =
    composite >= 72 ? "Hồ sơ tốt — có triển vọng rõ rệt" :
    composite >= 50 ? "Hồ sơ khá — cần cải thiện một số điểm" :
    "Hồ sơ cần bổ sung đáng kể trước khi apply";

  // ── Scrollspy ────────────────────────────────────────────────────────────
  const [activeSection, setActiveSection] = useState<string>("verdict");
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const setRef = useCallback(
    (id: string) => (el: HTMLDivElement | null) => { sectionRefs.current[id] = el; },
    []
  );

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        // Find topmost intersecting section
        const visible = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-100px 0px -55% 0px", threshold: 0 }
    );
    SECTIONS.forEach(s => {
      const el = sectionRefs.current[s.id];
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollTo = (id: string) => {
    const el = sectionRefs.current[id];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ── Accordion ────────────────────────────────────────────────────────────
  const [openDims, setOpenDims] = useState<Set<string>>(new Set());
  const toggleDim = (id: string) =>
    setOpenDims(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const openAll  = () => setOpenDims(new Set(dimensions.map(d => d.dimension)));
  const closeAll = () => setOpenDims(new Set());

  return (
    <div className="space-y-4">

        {/* Missing info banner */}
        {missingInfo.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 animate-fade-in">
            <span className="text-base flex-shrink-0 mt-0.5">📎</span>
            <div>
              <p className="text-xs font-bold text-amber-800 mb-1">Bổ sung để phân tích chính xác hơn:</p>
              <ul className="space-y-0.5">
                {missingInfo.map((m, i) => (
                  <li key={i} className="text-xs text-amber-700 flex gap-1.5">
                    <span className="text-amber-400 flex-shrink-0">→</span>{m}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ─── Verdict ─────────────────────────────────────────────────── */}
        <div ref={setRef("verdict")} id="verdict"
          className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm animate-fade-in">
          <p className="label-eyebrow text-slate-400 mb-3">Đánh giá tổng thể</p>
          <div className="flex items-center gap-4">
            <ScoreRing score={composite} size={76} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-snug">{verdictLabel}</p>
              {/* Stacked distribution bar */}
              <div className="mt-2.5 h-1.5 flex rounded-full overflow-hidden gap-px">
                {counts.strong   > 0 && <div style={{flex:counts.strong}}   className="bg-emerald-400" />}
                {counts.good     > 0 && <div style={{flex:counts.good}}     className="bg-sky-400"     />}
                {counts.moderate > 0 && <div style={{flex:counts.moderate}} className="bg-amber-400"   />}
                {counts.weak     > 0 && <div style={{flex:counts.weak}}     className="bg-red-400"     />}
                {counts.unknown  > 0 && <div style={{flex:counts.unknown}}  className="bg-slate-200"   />}
              </div>
              {/* Legend */}
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                {(["strong","good","moderate","weak","unknown"] as DimensionLevel[]).map(l =>
                  counts[l] > 0 ? (
                    <span key={l} className={`flex items-center gap-1.5 text-[11px] ${LEVEL_CFG[l].text}`}>
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${LEVEL_CFG[l].dot}`} />
                      {counts[l]} {LEVEL_CFG[l].label}
                    </span>
                  ) : null
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ─── Snapshot strip ──────────────────────────────────────────── */}
        <div ref={setRef("snapshot")} id="snapshot" className="animate-fade-in stagger-1">
          <div className="flex items-center justify-between mb-2 px-0.5">
            <p className="label-eyebrow text-slate-400">Snapshot</p>
            <p className="text-[10px] text-slate-300">Tap để xem chi tiết</p>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {dimensions.map((d, i) => {
              const cfg = LEVEL_CFG[d.level];
              const isOpen = openDims.has(d.dimension);
              return (
                <button
                  key={d.dimension}
                  onClick={() => {
                    toggleDim(d.dimension);
                    setTimeout(() => scrollTo("dimensions"), 60);
                  }}
                  className={`flex flex-col gap-1.5 p-2 rounded-xl border transition-all text-left
                    ${isOpen
                      ? `${cfg.badge} ring-2 ring-offset-1 ${cfg.ring}`
                      : "border-slate-100 bg-white hover:border-slate-200"
                    }`}
                >
                  {/* Row: index + dot */}
                  <div className="flex items-center justify-between w-full">
                    <span className="mono text-[9px] text-slate-400 font-medium">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                  </div>
                  {/* Label */}
                  <p className="text-[10px] font-semibold text-slate-700 leading-tight line-clamp-2">{d.label}</p>
                  {/* Score */}
                  <p className="mono tnum">
                    <span className="text-base font-bold text-slate-900">{d.score}</span>
                    <span className="text-[9px] text-slate-400">/100</span>
                  </p>
                  {/* Bar */}
                  <div className="w-full h-0.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full anim-bar ${cfg.bar}`} style={{ width:`${d.score}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ─── Dimensions accordion ────────────────────────────────────── */}
        <div ref={setRef("dimensions")} id="dimensions"
          className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm animate-fade-in stagger-2">
          {/* Section header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-2.5 border-b border-slate-50">
            <p className="text-xs font-bold text-slate-900">8 Tiêu chí đánh giá</p>
            <div className="flex items-center gap-1.5">
              <button onClick={closeAll}
                className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors px-2 py-1 rounded-lg hover:bg-slate-50">
                Thu gọn
              </button>
              <button onClick={openAll}
                className="text-[11px] bg-slate-50 hover:bg-slate-100 text-slate-600 font-semibold px-2.5 py-1 rounded-lg transition-colors">
                Mở hết
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-50">
            {dimensions.map(d => {
              const cfg = LEVEL_CFG[d.level];
              const isOpen = openDims.has(d.dimension);
              return (
                <div key={d.dimension}>
                  {/* Row header — clickable */}
                  <button
                    onClick={() => toggleDim(d.dimension)}
                    className="w-full flex items-center gap-2.5 px-4 py-3 hover:bg-slate-50/80 transition-colors text-left group"
                  >
                    <span className="text-sm w-5 text-center flex-shrink-0">{DIM_ICONS[d.dimension] ?? "•"}</span>
                    <span className="flex-1 text-xs font-semibold text-slate-800 leading-snug">{d.label}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex-shrink-0 ${cfg.badge}`}>
                      {cfg.label}
                    </span>
                    <span className={`text-slate-300 group-hover:text-slate-500 transition-all duration-200 flex-shrink-0 text-[10px] ${isOpen ? "rotate-180" : ""} inline-block`}>
                      ▼
                    </span>
                  </button>

                  {/* Accordion body */}
                  <div className={`expand ${isOpen ? "open" : ""}`}>
                    <div>
                      <div className="px-4 pb-4 pt-2.5 ml-7 border-t border-slate-50">
                        {d.explanation ? (
                          <ul className="space-y-1.5">
                            {d.explanation
                              .split(/(?<=[.!?])\s+/)
                              .map(s => s.trim())
                              .filter(s => s.length > 4)
                              .map((s, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                                  <span className="text-xs text-slate-600 leading-relaxed">{s}</span>
                                </li>
                              ))
                            }
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-400 italic">Chưa có phân tích chi tiết.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── Insights ────────────────────────────────────────────────── */}
        {insights.length > 0 && (
          <div ref={setRef("insights")} id="insights"
            className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm animate-fade-in stagger-4">
            <p className="text-xs font-bold text-slate-900 mb-3">{insights.length} AI Insight từ hồ sơ của bạn</p>
            <ul className="space-y-2.5">
              {insights.map(ins => (
                <li key={ins.id} className="flex items-start gap-2">
                  <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${INSIGHT_DOT[ins.type] ?? "bg-slate-300"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 leading-snug">
                      {ins.title}
                    </p>
                    {ins.explanation && ins.explanation !== ins.title && (
                      <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                        {ins.explanation}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-center text-[11px] text-slate-300 px-4 pb-2">
          Đánh giá sơ bộ — verify trực tiếp với trường trước khi apply.
        </p>

    </div>
  );
}
