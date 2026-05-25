"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import StreamingMarkdown from "@/components/StreamingMarkdown";
import { StudentProfile } from "@/lib/types";
import MarchLogo from "@/components/MarchLogo";

// ── Types & Static Data ────────────────────────────────────────────────────────

type ScholarshipStep = { label: string; detail: string };
type Scholarship = { name: string; desc: string; cover: string; link: string; steps: ScholarshipStep[] };

const SCHOLARSHIPS: Scholarship[] = [
  {
    name: "DAAD",
    cover: "Học phí + €934/tháng + bảo hiểm + vé máy bay",
    desc: "Học bổng uy tín nhất cho thạc sĩ tại Đức. Yêu cầu học thuật cao. Sau tốt nghiệp được ở lại 18 tháng tìm việc.",
    steps: [
      { label: "T8–10", detail: "CV học thuật, motivation letter, 2 thư giới thiệu từ GS, bảng điểm, IELTS/TOEFL" },
      { label: "T10–11", detail: "Nộp online tại daad.de — deadline thường 15/11" },
      { label: "T1–3", detail: "Phỏng vấn video call nếu lọt shortlist" },
      { label: "T4–5", detail: "Nhận kết quả → nhập học + xin visa sinh viên" },
    ],
    link: "https://www.daad.de/en/study-and-research-in-germany/scholarships/",
  },
  {
    name: "Deutschlandstipendium",
    cover: "€300/tháng — không ảnh hưởng học bổng khác",
    desc: "Nộp qua từng trường sau khi được nhập học. Không cần tiếng Đức, chỉ cần thành tích học tập tốt.",
    steps: [
      { label: "Bước 1", detail: "Nhận thư nhập học từ trường Đức" },
      { label: "Bước 2", detail: "Tìm portal Deutschlandstipendium trên website trường" },
      { label: "Bước 3", detail: "Nộp CV + motivation letter + bảng điểm — deadline T6–9" },
      { label: "Bước 4", detail: "Kết quả trước khi bắt đầu học kỳ" },
    ],
    link: "https://www.deutschlandstipendium.de/en/",
  },
];

type TimelineRow = { period: string; tasks: string[]; color: string };
const TIMELINE_STATIC: TimelineRow[] = [
  { period: "T1–2",  tasks: ["Hoàn thiện CV học thuật", "Xin bảng điểm công chứng"],                              color: "bg-pink-400" },
  { period: "T3–4",  tasks: ["Thi IELTS / TOEFL", "Xác định 3–5 trường mục tiêu"],                                color: "bg-pink-500" },
  { period: "T5–6",  tasks: ["Viết Motivation Letter / SOP", "Liên hệ 2 giảng viên xin thư giới thiệu"],          color: "bg-rose-400" },
  { period: "T7–8",  tasks: ["Làm APS Certificate", "Nộp hồ sơ qua Uni-Assist hoặc trực tiếp"],                  color: "bg-orange-400" },
  { period: "T9–10", tasks: ["Nộp DAAD (deadline ~15/11)", "Theo dõi email từ trường"],                            color: "bg-amber-400" },
  { period: "T11–12",tasks: ["Nhận thư nhập học", "Mở Sperrkonto €11,904 · Xin visa D"],                          color: "bg-green-400" },
];

type DocItem = { name: string; note: string };
type DocGroup = { title: string; icon: string; items: DocItem[] };

const DOCUMENTS: DocGroup[] = [
  {
    title: "Học thuật",
    icon: "🎓",
    items: [
      { name: "Bảng điểm đại học", note: "Công chứng + dịch tiếng Anh" },
      { name: "Bằng tốt nghiệp / Giấy xác nhận", note: "Bản sao công chứng" },
      { name: "CV học thuật", note: "Khuyến nghị dùng format Europass" },
    ],
  },
  {
    title: "Ngôn ngữ",
    icon: "🗣️",
    items: [
      { name: "IELTS ≥ 6.5 hoặc TOEFL iBT ≥ 88", note: "Còn hiệu lực khi nhập học" },
      { name: "Tiếng Đức B2–C1", note: "Nếu chương trình dạy bằng tiếng Đức" },
    ],
  },
  {
    title: "Hồ sơ cá nhân",
    icon: "📝",
    items: [
      { name: "Motivation Letter / SOP", note: "1–2 trang, khác nhau theo từng trường" },
      { name: "2–3 Thư giới thiệu (LoR)", note: "Từ giảng viên hoặc supervisor" },
      { name: "Hộ chiếu còn hiệu lực", note: "Bản scan khi nộp online" },
      { name: "Ảnh thẻ chuẩn passport", note: "" },
    ],
  },
  {
    title: "Visa & Tài chính",
    icon: "💳",
    items: [
      { name: "APS Certificate", note: "Bắt buộc cho sinh viên Việt Nam" },
      { name: "Sperrkonto (Blocked account)", note: "Tối thiểu €11,904 — Deutsche Bank, Coracle…" },
      { name: "Giấy nhập học (Zulassung)", note: "Do trường cấp — cần để làm visa" },
      { name: "Bảo hiểm y tế sinh viên", note: "TK / Barmer / AOK" },
    ],
  },
];

const SEARCHING_STEPS = [
  "🔍 Đang kiểm tra TU Munich, LMU Munich...",
  "🔍 Đang kiểm tra Mannheim, Frankfurt School...",
  "🔍 Đang kiểm tra ESMT Berlin, WHU, Goethe...",
  "🔍 Đang kiểm tra RWTH Aachen, FU Berlin...",
  "📊 Đang tổng hợp kết quả...",
];

const SCHOOL_NAME_MAP: Record<string, string> = {
  "tum": "Technical University of Munich",
  "tu munich": "Technical University of Munich",
  "lmu": "Ludwig Maximilian University of Munich",
  "fau": "Friedrich-Alexander University Erlangen-Nürnberg",
  "rwth": "RWTH Aachen University",
  "fu berlin": "Freie Universität Berlin",
  "hu berlin": "Humboldt University Berlin",
  "goethe": "Goethe University Frankfurt",
  "frankfurt school": "Frankfurt School of Finance & Management",
  "whu": "WHU - Otto Beisheim School of Management",
  "esmt": "ESMT Berlin",
};
function normalizeSchoolName(raw: string): string {
  const key = raw.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  return SCHOOL_NAME_MAP[key] ?? raw;
}
function parsePrograms(content: string): { program: string; school: string }[] {
  const result: { program: string; school: string }[] = [];
  const seen = new Set<string>();
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || trimmed.includes("---")) continue;
    const cols = trimmed.split("|").map(c => c.trim()).filter(Boolean);
    if (cols.length < 3) continue;
    const rawSchool = cols[0].replace(/\*+/g, "").trim();
    const program = cols[2].replace(/\*+/g, "").trim();
    if (!rawSchool || rawSchool.length < 2) continue;
    if (["university","program","trường","chương trình","thành phố"].includes(rawSchool.toLowerCase())) continue;
    const school = normalizeSchoolName(rawSchool);
    const key = `${school}|${program}`;
    if (!seen.has(key)) { seen.add(key); result.push({ school, program }); }
  }
  return result;
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function ShortlistPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [searchStep, setSearchStep] = useState(0);
  const [aiSuggestion, setAiSuggestion] = useState("");
  const [aiSuggestionLoading, setAiSuggestionLoading] = useState(false);
  const [aiSuggestionDone, setAiSuggestionDone] = useState(false);
  const [aiSuggestionVisible, setAiSuggestionVisible] = useState(false);
  const [openScholarship, setOpenScholarship] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"schools" | "timeline" | "docs">("schools");

  const abortRef = useRef<AbortController | null>(null);
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const ps = sessionStorage.getItem("march_profile");
    if (!ps) { router.replace("/profile"); return; }
    const p = JSON.parse(ps) as StudentProfile;
    setProfile(p);
    searchPrograms(p);
    return () => {
      abortRef.current?.abort();
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAiSuggestion = async (p: StudentProfile, schools: string[]) => {
    if (!schools.length) { setAiSuggestionLoading(false); return; }
    try {
      const res = await fetch("/api/ai-suggestion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p, schools }),
      });
      if (!res.ok || !res.body) { setAiSuggestion("❌ Không thể tải phân tích AI."); setAiSuggestionDone(true); return; }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done: d, value } = await reader.read();
        if (d) break;
        full += decoder.decode(value, { stream: true });
        setAiSuggestion(full);
      }
      setAiSuggestionDone(true);
    } catch (err) {
      setAiSuggestion(`❌ Lỗi: ${err instanceof Error ? err.message : "unknown"}`);
      setAiSuggestionDone(true);
    } finally {
      setAiSuggestionLoading(false);
    }
  };

  const searchPrograms = async (p: StudentProfile) => {
    setLoading(true); setContent(""); setDone(false);
    setSearchStep(0); setAiSuggestion("");
    setAiSuggestionLoading(false); setAiSuggestionDone(false); setAiSuggestionVisible(false);
    abortRef.current = new AbortController();
    let step = 0;
    stepTimerRef.current = setInterval(() => {
      step = Math.min(step + 1, SEARCHING_STEPS.length - 1);
      setSearchStep(step);
    }, 3500);
    try {
      const res = await fetch("/api/search-programs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p }),
        signal: abortRef.current.signal,
      });
      if (!res.ok || !res.body) { setContent("❌ Không thể kết nối."); setDone(true); return; }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done: d, value } = await reader.read();
        if (d) break;
        full += decoder.decode(value, { stream: true });
        setContent(full);
      }
      setDone(true);
      setAiSuggestionVisible(true);
      setAiSuggestionLoading(true);
      const parsed = parsePrograms(full);
      const schools = [...new Set(parsed.map(p => p.school))].slice(0, 3);
      fetchAiSuggestion(p, schools.length ? schools : ["Technical University of Munich", "LMU Munich"]);
    } catch (err) {
      if ((err as Error).name !== "AbortError") { setContent("❌ Lỗi kết nối."); setDone(true); }
    } finally {
      setLoading(false);
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
    }
  };

  if (!profile) return (
    <div className="min-h-screen bg-[#FFF8FC] flex items-center justify-center">
      <div className="text-slate-400 text-sm">Đang tải...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FFF8FC]">
      {/* Orbs */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="orb orb-pink w-80 h-80 top-[-80px] right-[-60px] opacity-40" />
        <div className="orb orb-blue w-64 h-64 bottom-[10%] left-[-40px] opacity-30" style={{ animationDelay: "-5s" }} />
      </div>

      {/* ── Header ── */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-pink-100 shadow-sm">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <a href="/profile"><MarchLogo size="sm" /></a>
            <button onClick={() => router.push("/reflection")}
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors ml-1">
              ← AI Summary
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1 text-blue-500 font-medium">🇩🇪 Đức</span>
          </div>
        </div>
      </div>

      {/* ── Main ── */}
      <div className="max-w-md mx-auto px-4 py-5 space-y-4 relative z-10">

        {/* Page title */}
        <div className="animate-fade-in">
          <div className="flex items-center gap-2.5 mb-0.5">
            <span className="step-badge">3</span>
            <h1 className="text-lg font-bold text-slate-900">Chương trình tại Đức</h1>
          </div>
          <p className="text-xs text-slate-400 ml-10">
            Danh sách đã xác minh · DAAD & Deutschlandstipendium
          </p>
        </div>

        {/* ── Tab bar ── */}
        <div className="flex bg-white border border-pink-100 rounded-2xl p-1 gap-1 shadow-sm">
          {([
            { key: "schools",   label: "Trường",   icon: "🏛️" },
            { key: "timeline",  label: "Timeline",  icon: "📅" },
            { key: "docs",      label: "Hồ sơ",     icon: "📋" },
          ] as const).map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === t.key
                  ? "bg-pink-500 text-white shadow-sm"
                  : "text-slate-500 hover:text-pink-500"
              }`}>
              <span>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* ══ TAB: TRƯỜNG ══════════════════════════════════════════════════════ */}
        {activeTab === "schools" && (
          <div className="space-y-4 animate-fade-in">

            {/* Loading */}
            {loading && content === "" && (
              <div className="bg-white border border-pink-100 rounded-2xl p-8 text-center shadow-sm">
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-pink-100 to-pink-50 flex items-center justify-center text-2xl">
                  🔍
                </div>
                <p className="text-slate-700 font-semibold text-sm mb-1">Đang tìm chương trình phù hợp...</p>
                <p className="text-pink-400 text-xs min-h-[16px] mb-4">{SEARCHING_STEPS[searchStep]}</p>
                <div className="loading-dots flex justify-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-pink-300" />
                  <span className="w-2 h-2 rounded-full bg-pink-300" />
                  <span className="w-2 h-2 rounded-full bg-pink-300" />
                </div>
              </div>
            )}

            {/* Results */}
            {content && (
              <div className="bg-white/90 border border-pink-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-pink-50 flex items-center justify-between">
                  <span className="font-semibold text-slate-800 text-sm">📋 Danh sách chương trình</span>
                  {loading && (
                    <div className="loading-dots flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-300" />
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-300" />
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-300" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <StreamingMarkdown content={content} loading={loading && content !== ""} />
                </div>
              </div>
            )}

            {/* AI Analysis */}
            {aiSuggestionVisible && (
              <div className="rounded-2xl overflow-hidden shadow-sm border border-pink-200"
                style={{ background: "linear-gradient(135deg,#fff5fb 0%,#fff 60%)" }}>
                <div className="px-4 py-3.5 border-b border-pink-100 flex items-center gap-3"
                  style={{ background: "linear-gradient(90deg,rgba(236,72,153,0.07) 0%,transparent 100%)" }}>
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 to-pink-600 flex items-center justify-center text-white text-sm shadow-sm">✨</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900 text-sm">Phân tích AI</p>
                    <p className="text-xs text-slate-400">Top trường phù hợp nhất với profile của bạn</p>
                  </div>
                  {aiSuggestionLoading && (
                    <div className="loading-dots flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-400" />
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-400" />
                      <span className="w-1.5 h-1.5 rounded-full bg-pink-400" />
                    </div>
                  )}
                </div>
                {aiSuggestionLoading && !aiSuggestion && (
                  <div className="p-5 space-y-3">
                    {[1,2,3].map(i => (
                      <div key={i} className="space-y-1.5 opacity-50">
                        <div className="h-3.5 bg-pink-100 rounded-full w-2/3 animate-pulse" />
                        <div className="h-3 bg-pink-50 rounded-full animate-pulse" />
                        <div className="h-3 bg-pink-50 rounded-full w-5/6 animate-pulse" />
                      </div>
                    ))}
                  </div>
                )}
                {aiSuggestion && (
                  <div className="p-4">
                    <StreamingMarkdown content={aiSuggestion} loading={aiSuggestionLoading && !aiSuggestionDone} />
                  </div>
                )}
              </div>
            )}

            {/* Scholarships */}
            {done && (
              <div className="bg-white/90 border border-pink-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-pink-50">
                  <span className="font-bold text-slate-900 text-sm">🎓 Học bổng tại Đức</span>
                </div>
                <div className="p-4 space-y-3">
                  {SCHOLARSHIPS.map(s => {
                    const isOpen = openScholarship === s.name;
                    return (
                      <div key={s.name} className="border border-pink-100 rounded-xl overflow-hidden">
                        <button onClick={() => setOpenScholarship(isOpen ? null : s.name)}
                          className="w-full text-left px-4 py-3 flex items-start justify-between gap-3 hover:bg-pink-50/50 transition-colors">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-slate-900">{s.name}</p>
                            <p className="text-xs text-pink-600 font-medium mt-0.5 leading-relaxed">{s.cover}</p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 mt-0.5">
                            <a href={s.link} target="_blank" rel="noopener noreferrer"
                              onClick={e => e.stopPropagation()}
                              className="text-xs text-pink-500 border border-pink-200 rounded-lg px-2 py-1 hover:bg-pink-100 transition-colors font-medium">
                              Web
                            </a>
                            <span className="text-slate-300 text-xs">{isOpen ? "▲" : "▼"}</span>
                          </div>
                        </button>
                        {isOpen && (
                          <div className="border-t border-pink-50 px-4 py-4 bg-pink-50/30 space-y-3">
                            <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                            <div className="space-y-2">
                              {s.steps.map((step, i) => (
                                <div key={i} className="flex gap-3 items-start">
                                  <span className="flex-shrink-0 text-xs font-bold text-pink-500 bg-white border border-pink-100 rounded-lg px-2 py-1 min-w-[56px] text-center shadow-sm">
                                    {step.label}
                                  </span>
                                  <p className="text-xs text-slate-600 leading-relaxed pt-1">{step.detail}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Refresh */}
            {done && (
              <div className="flex justify-center pb-2">
                <button onClick={() => searchPrograms(profile!)}
                  className="text-xs text-slate-400 hover:text-pink-500 transition-colors flex items-center gap-1.5">
                  ↺ <span>Tìm lại</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* ══ TAB: TIMELINE ════════════════════════════════════════════════════ */}
        {activeTab === "timeline" && (
          <div className="space-y-3 animate-fade-in">
            <div className="bg-white border border-pink-100 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-pink-50">
                <p className="font-bold text-slate-900 text-sm">📅 Timeline chuẩn bị — Đức</p>
                <p className="text-xs text-slate-400 mt-0.5">Bắt đầu từ tháng đầu tiên, nhập học sau ~12 tháng</p>
              </div>
              <div className="p-4 space-y-3">
                {TIMELINE_STATIC.map((row, i) => (
                  <div key={i} className="flex gap-3 items-start">
                    {/* Period badge */}
                    <div className={`flex-shrink-0 w-14 h-7 rounded-lg ${row.color} flex items-center justify-center`}>
                      <span className="text-white text-xs font-bold">{row.period}</span>
                    </div>
                    {/* Tasks */}
                    <div className="flex-1 space-y-1 pt-0.5">
                      {row.tasks.map((t, j) => (
                        <div key={j} className="flex items-start gap-1.5">
                          <span className="mt-1 w-1.5 h-1.5 rounded-full bg-pink-300 flex-shrink-0" />
                          <span className="text-xs text-slate-700 leading-relaxed">{t}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {/* Visual progress bar */}
              <div className="px-4 pb-4">
                <div className="flex rounded-xl overflow-hidden h-2 gap-px">
                  {TIMELINE_STATIC.map((row, i) => (
                    <div key={i} className={`flex-1 ${row.color} opacity-70`} />
                  ))}
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>Tháng 1</span>
                  <span>Tháng 12</span>
                </div>
              </div>
            </div>

            {/* Quick note */}
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
              <p className="text-xs font-semibold text-amber-700 mb-1.5">⚠️ Lưu ý quan trọng</p>
              <ul className="space-y-1">
                {[
                  "APS Certificate cần 6–8 tuần xử lý — đăng ký sớm",
                  "Uni-Assist nhận hồ sơ từ T11 năm trước cho WS tiếp theo",
                  "DAAD deadline cứng: 15/11 hằng năm",
                  "Sperrkonto cần ~3–4 tuần để mở và nạp tiền",
                ].map((note, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-amber-800">
                    <span className="mt-1 w-1 h-1 rounded-full bg-amber-400 flex-shrink-0" />
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ══ TAB: HỒ SƠ ═══════════════════════════════════════════════════════ */}
        {activeTab === "docs" && (
          <div className="space-y-3 animate-fade-in">
            {DOCUMENTS.map(group => (
              <div key={group.title} className="bg-white border border-pink-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-pink-50 flex items-center gap-2">
                  <span className="text-base">{group.icon}</span>
                  <span className="font-bold text-slate-800 text-sm">{group.title}</span>
                </div>
                <div className="p-4 space-y-3">
                  {group.items.map((item, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <div className="mt-0.5 w-5 h-5 rounded-full border-2 border-pink-200 flex-shrink-0 flex items-center justify-center">
                        <div className="w-2 h-2 rounded-full bg-pink-100" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-800 font-medium leading-snug">{item.name}</p>
                        {item.note && (
                          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{item.note}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {/* Tip box */}
            <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
              <p className="text-xs font-semibold text-blue-700 mb-1.5">💡 Mẹo tiết kiệm thời gian</p>
              <ul className="space-y-1">
                {[
                  "Dùng Uni-Assist để nộp cho nhiều trường cùng 1 hồ sơ gốc",
                  "APS yêu cầu bằng + bảng điểm gốc — đặt sớm nếu tốt nghiệp mới",
                  "Template motivation letter tốt nhất: cấu trúc Why-You, Why-This-Program, Why-Germany",
                  "Thư giới thiệu gửi trực tiếp từ email giảng viên sẽ có uy tín hơn",
                ].map((tip, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-blue-800">
                    <span className="mt-1 w-1 h-1 rounded-full bg-blue-400 flex-shrink-0" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Bottom padding for mobile scroll */}
        <div className="h-6" />
      </div>
    </div>
  );
}
