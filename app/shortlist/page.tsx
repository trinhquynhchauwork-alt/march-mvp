"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import StreamingMarkdown from "@/components/StreamingMarkdown";
import { StudentProfile } from "@/lib/types";
import MarchLogo from "@/components/MarchLogo";

type ScholarshipStep = { label: string; detail: string };
type Scholarship = { name: string; desc: string; cover: string; link: string; steps: ScholarshipStep[] };

const SCHOLARSHIPS: { country: string; items: Scholarship[] }[] = [
  {
    country: "🇩🇪 Đức",
    items: [
      {
        name: "DAAD — Học bổng Chính phủ Đức",
        cover: "Toàn phần hoặc bán phần: học phí + €934/tháng sinh hoạt + bảo hiểm y tế + vé máy bay",
        desc: "Học bổng uy tín nhất cho nghiên cứu & thạc sĩ tại Đức. Yêu cầu học thuật cao, có thể cần tiếng Đức cho một số ngành. Sau khi tốt nghiệp có thể xin Job Seeker Visa 18 tháng ở lại tìm việc.",
        steps: [
          { label: "Tháng 8–10", detail: "Chuẩn bị hồ sơ: CV học thuật, motivation letter, 2 thư giới thiệu từ GS, bảng điểm, IELTS/TOEFL" },
          { label: "Tháng 10–11", detail: "Nộp hồ sơ online tại portal DAAD (daad.de). Deadline thường 15/11 cho năm học tiếp theo" },
          { label: "Tháng 1–3", detail: "Phỏng vấn (nếu lọt vào shortlist). DAAD thường phỏng vấn qua video call" },
          { label: "Tháng 4–5", detail: "Nhận kết quả. Nếu đậu, tiến hành nhập học và xin visa sinh viên Đức (Visum zu Studienzwecken)" },
        ],
        link: "https://www.daad.de/en/study-and-research-in-germany/scholarships/",
      },
      {
        name: "Deutschlandstipendium",
        cover: "€300/tháng (không giới hạn thời gian học), không ảnh hưởng các học bổng khác",
        desc: "Nộp trực tiếp qua từng trường sau khi được nhập học. Không cần chứng minh tài chính hay tiếng Đức — chỉ cần thành tích học tập và hoạt động ngoại khóa.",
        steps: [
          { label: "Bước 1", detail: "Được nhập học tại trường Đức (có thể apply song song với nhập học)" },
          { label: "Bước 2", detail: "Tìm trang Deutschlandstipendium trên website của trường mình nhập học" },
          { label: "Bước 3", detail: "Nộp CV, motivation letter, bảng điểm qua portal của trường — deadline thường tháng 6–9" },
          { label: "Bước 4", detail: "Kết quả công bố trước khi học kỳ bắt đầu. Học bổng gia hạn mỗi năm nếu duy trì GPA" },
        ],
        link: "https://www.deutschlandstipendium.de/en/",
      },
    ],
  },
  {
    country: "🇭🇺 Hungary",
    items: [
      {
        name: "Stipendium Hungaricum (SH)",
        cover: "Toàn phần: miễn 100% học phí + ký túc xá miễn phí hoặc €130/tháng hỗ trợ thuê nhà + bảo hiểm y tế",
        desc: "Học bổng song phương Việt Nam–Hungary. Phổ biến nhất với sinh viên Việt Nam apply Hungary. Quy trình BẮT BUỘC phải qua 2 kênh song song: đề cử từ Bộ GD&ĐT VN và nộp trực tiếp vào trường.",
        steps: [
          { label: "Tháng 10–11", detail: "Theo dõi thông báo từ Bộ GD&ĐT Việt Nam (moet.gov.vn) và Cục Hợp tác Quốc tế về việc mở đơn SH. Deadline đề cử thường tháng 1–2" },
          { label: "Tháng 11–1", detail: "Chuẩn bị hồ sơ: CV, motivation letter, 2 thư giới thiệu, bảng điểm có công chứng + dịch thuật, IELTS/TOEFL, hộ chiếu còn hạn" },
          { label: "Tháng 1–2", detail: "Nộp ĐỒNG THỜI: (1) Hồ sơ giấy tại Cục HTQT Bộ GD&ĐT để được đề cử chính thức; (2) Apply online trực tiếp vào các trường Hungary trên portal stipendiumhungaricum.hu" },
          { label: "Tháng 3–4", detail: "Trường Hungary phỏng vấn và quyết định admission. Có thể phỏng vấn online" },
          { label: "Tháng 5–6", detail: "Nhận kết quả học bổng. Nếu đậu, làm visa D (visa sinh viên Hungary) tại Đại sứ quán Hungary ở Hà Nội hoặc TP.HCM" },
        ],
        link: "https://stipendiumhungaricum.hu/apply/",
      },
    ],
  },
];

const SEARCHING_STEPS = [
  "🔍 Đang kiểm tra TU Munich, LMU Munich...",
  "🔍 Đang kiểm tra University of Mannheim, Frankfurt School...",
  "🔍 Đang kiểm tra ESMT Berlin, WHU, Goethe...",
  "🔍 Đang kiểm tra Corvinus University of Budapest...",
  "🔍 Đang kiểm tra Central European University, BME...",
  "📊 Đang tổng hợp kết quả...",
];

// Map known abbreviations/variants → canonical full name for reliable grouping
const SCHOOL_NAME_MAP: Record<string, string> = {
  "tum": "Technical University of Munich",
  "tu munich": "Technical University of Munich",
  "lmu": "Ludwig Maximilian University of Munich",
  "lmu munich": "Ludwig Maximilian University of Munich",
  "fau": "Friedrich-Alexander University Erlangen-Nürnberg",
  "rwth": "RWTH Aachen University",
  "rwth aachen": "RWTH Aachen University",
  "fu berlin": "Freie Universität Berlin",
  "freie universitat berlin": "Freie Universität Berlin",
  "hu berlin": "Humboldt University Berlin",
  "humboldt university of berlin": "Humboldt University Berlin",
  "goethe": "Goethe University Frankfurt",
  "goethe university": "Goethe University Frankfurt",
  "frankfurt school": "Frankfurt School of Finance & Management",
  "whu": "WHU - Otto Beisheim School of Management",
  "esmt": "ESMT Berlin",
  "corvinus": "Corvinus University of Budapest",
  "bme": "Budapest University of Technology and Economics (BME)",
  "ceu": "Central European University (CEU)",
  "elte": "Eötvös Loránd University (ELTE)",
  "bueb": "Budapest University of Economics and Business (BUEB / BGE)",
  "bge": "Budapest University of Economics and Business (BUEB / BGE)",
};

function normalizeSchoolName(raw: string): string {
  const key = raw.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  return SCHOOL_NAME_MAP[key] ?? raw;
}

function parsePrograms(content: string): { program: string; school: string }[] {
  const result: { program: string; school: string }[] = [];
  const seen = new Set<string>();
  for (const line of content.split("\n")) {
    // Accept any line with pipe chars (AI may indent or add spaces before |)
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    if (trimmed.includes("---")) continue; // separator row
    const cols = trimmed.split("|").map(c => c.trim()).filter(Boolean);
    if (cols.length < 2) continue;
    const rawSchool = cols[0].replace(/\*+/g, "").trim();
    const program = cols[1].replace(/\*+/g, "").trim();
    // Skip header rows
    if (!rawSchool || rawSchool.length < 2) continue;
    if (["university", "program", "trường", "chương trình"].includes(rawSchool.toLowerCase())) continue;
    const school = normalizeSchoolName(rawSchool);
    const key = `${school}|${program}`;
    if (!seen.has(key)) { seen.add(key); result.push({ program, school }); }
  }
  return result;
}

function filterByCountry(content: string, country: string): string {
  if (!country) return content;
  // Match ## or ### headers, optional "BẢNG N:" prefix before flag emoji
  const deMatch = content.match(/#{2,3}\s*(?:BẢNG\s*\d+:\s*)?🇩🇪[^\n]*\n([\s\S]*?)(?=#{2,3}\s*(?:BẢNG\s*\d+:\s*)?🇭🇺|$)/);
  const huMatch = content.match(/#{2,3}\s*(?:BẢNG\s*\d+:\s*)?🇭🇺[^\n]*\n([\s\S]*?)(?=#{2,3}\s*(?:BẢNG\s*\d+:\s*)?🇩🇪|💡|$)/);
  if (country === "Đức" && deMatch) return `## 🇩🇪 Đức\n${deMatch[1]}`;
  if (country === "Hungary" && huMatch) return `## 🇭🇺 Hungary\n${huMatch[1]}`;
  return content;
}

export default function ShortlistPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [countryFilter, setCountryFilter] = useState("");
  const [searchStep, setSearchStep] = useState(0);
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const stepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const ps = sessionStorage.getItem("march_profile");
    const rs = sessionStorage.getItem("march_reflection");
    if (!ps || !rs) { router.replace("/profile"); return; }
    const p = JSON.parse(ps) as StudentProfile;
    setProfile(p);
    searchPrograms(p);
    return () => {
      abortRef.current?.abort();
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const searchPrograms = async (p: StudentProfile) => {
    setLoading(true);
    setContent("");
    setDone(false);
    setSelectedSchools([]);
    setCountryFilter("");
    setSearchStep(0);
    abortRef.current = new AbortController();

    // Animate search steps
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
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        setContent(full);
      }
      setDone(true);
    } catch (err) {
      if ((err as Error).name !== "AbortError") { setContent("❌ Lỗi kết nối."); setDone(true); }
    } finally {
      setLoading(false);
      if (stepTimerRef.current) clearInterval(stepTimerRef.current);
    }
  };

  const displayContent = countryFilter ? filterByCountry(content, countryFilter) : content;
  const parsedPrograms = done ? parsePrograms(displayContent || content) : [];

  // Group programs by school so same-school programs are always adjacent
  const schoolGroups = parsedPrograms.reduce<Record<string, string[]>>((acc, { school, program }) => {
    if (!acc[school]) acc[school] = [];
    acc[school].push(program);
    return acc;
  }, {});
  const groupedSchools = Object.keys(schoolGroups).sort((a, b) => a.localeCompare(b));

  const toggleSchool = (key: string) =>
    setSelectedSchools(s => s.includes(key) ? s.filter(x => x !== key) : [...s, key]);

  const addCustom = () => {
    const n = customInput.trim();
    if (!n || selectedSchools.includes(n)) return;
    setSelectedSchools(s => [...s, n]);
    setCustomInput("");
  };

  const handleActionPlan = () => {
    if (!selectedSchools.length) return;
    sessionStorage.setItem("march_shortlist", JSON.stringify({ content, selectedSchools }));
    router.push("/action-plan");
  };

  if (!profile) return (
    <div className="min-h-screen bg-[#FFF8FC] flex items-center justify-center">
      <div className="text-slate-400">Đang tải...</div>
    </div>
  );

  const inp = "flex-1 bg-white border border-pink-100 rounded-xl px-4 py-2.5 text-slate-800 placeholder-slate-300 focus:outline-none focus:border-pink-300 text-sm transition-all";

  return (
    <div className="min-h-screen bg-[#FFF8FC] flex flex-col">
      {/* Header */}
      <div className="border-b border-pink-100 px-6 py-4 sticky top-0 bg-white/90 backdrop-blur z-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <a href="/profile"><MarchLogo size="md" /></a>
            <button onClick={() => router.push("/reflection")}
              className="text-xs text-slate-400 hover:text-slate-700 transition-colors">← AI Summary</button>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xs bg-blue-50 border border-blue-100 rounded-full px-3 py-1 text-blue-500">🇩🇪 Đức</span>
            <span className="text-xs bg-pink-50 border border-pink-100 rounded-full px-3 py-1 text-pink-400">🇭🇺 Hungary</span>
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 md:px-6 py-8">
        <div className="max-w-7xl mx-auto space-y-6">

          <div className="animate-fade-in flex items-center gap-3">
            <span className="step-badge">3</span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Chương trình tại Đức & Hungary</h1>
              <p className="text-xs text-slate-400 mt-0.5">Dữ liệu từ các trường đã được xác minh — bao gồm cơ hội học bổng DAAD & Stipendium Hungaricum</p>
            </div>
          </div>

          {/* Country filter */}
          <div className="flex gap-2 flex-wrap animate-fade-in">
            {["", "Đức", "Hungary"].map((c) => (
              <button key={c || "all"} onClick={() => setCountryFilter(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  countryFilter === c ? "bg-pink-500 text-white" : "bg-white border border-pink-100 text-slate-500 hover:border-pink-200"
                }`}>
                {c === "" ? "Tất cả" : c === "Đức" ? "🇩🇪 Đức" : "🇭🇺 Hungary"}
              </button>
            ))}
          </div>

          {/* Loading / searching animation */}
          {loading && content === "" && (
            <div className="bg-white border border-pink-100 rounded-2xl p-8 text-center animate-fade-in shadow-sm">
              <div className="text-3xl mb-4">🔍</div>
              <p className="text-slate-700 font-medium">Agent đang tìm kiếm chương trình...</p>
              <p className="text-pink-400 text-sm mt-3 font-medium min-h-[20px] transition-all">{SEARCHING_STEPS[searchStep]}</p>
              <div className="loading-dots flex justify-center gap-1.5 mt-4">
                <span className="w-2 h-2 rounded-full bg-pink-300" />
                <span className="w-2 h-2 rounded-full bg-pink-300" />
                <span className="w-2 h-2 rounded-full bg-pink-300" />
              </div>
            </div>
          )}

          {/* Results */}
          {(displayContent || (!done && content)) && (
            <div className="animate-fade-in bg-white border border-pink-100 rounded-2xl p-4 md:p-6 shadow-sm overflow-x-auto">
              <StreamingMarkdown content={displayContent || content} loading={loading && content !== ""} />
            </div>
          )}

          {/* Scholarships */}
          {done && (
            <div className="animate-fade-in bg-white border border-pink-100 rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2">
                <span className="text-lg">🎓</span>
                <h3 className="text-base font-bold text-slate-900">Học bổng</h3>
              </div>
              {SCHOLARSHIPS.filter(g => !countryFilter || g.country.toLowerCase().includes(countryFilter.toLowerCase())).map(({ country, items }) => (
                <div key={country} className="space-y-4">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-pink-50 pb-2">{country}</p>
                  {items.map(s => (
                    <div key={s.name} className="border border-pink-100 rounded-2xl overflow-hidden">
                      {/* Header */}
                      <div className="bg-pink-50 px-5 py-4 flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900">{s.name}</p>
                          <p className="text-xs text-pink-600 font-semibold mt-0.5">{s.cover}</p>
                        </div>
                        <a href={s.link} target="_blank" rel="noopener noreferrer"
                          className="flex-shrink-0 text-xs text-pink-500 border border-pink-200 rounded-lg px-3 py-1.5 hover:bg-pink-100 transition-colors font-medium">
                          Xem →
                        </a>
                      </div>
                      {/* Description */}
                      <div className="px-5 py-3 border-b border-pink-50">
                        <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                      </div>
                      {/* Timeline steps */}
                      <div className="px-5 py-4 space-y-3">
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Timeline & Quy trình</p>
                        {s.steps.map((step, i) => (
                          <div key={i} className="flex gap-3">
                            <span className="flex-shrink-0 text-xs font-bold text-pink-500 bg-pink-50 border border-pink-100 rounded-lg px-2 py-1 min-w-[90px] text-center leading-tight">
                              {step.label}
                            </span>
                            <p className="text-xs text-slate-600 leading-relaxed pt-1">{step.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Program selection */}
          {done && parsedPrograms.length > 0 && (
            <div className="animate-fade-in bg-white border border-pink-100 rounded-2xl p-6 space-y-5 shadow-sm">
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-1">Chọn trường để tạo Action Plan</h3>
                <p className="text-slate-400 text-sm">Verify tên chương trình chính xác tại link của từng trường trước khi apply.</p>
              </div>
              <div className="max-h-[560px] overflow-y-auto pr-1 space-y-4">
                {groupedSchools.map(school => (
                  <div key={school}>
                    <p className="text-xs font-bold text-slate-500 mb-1.5 flex items-center gap-2">
                      <span className="shrink-0">{school}</span>
                      <span className="flex-1 border-t border-pink-100" />
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {schoolGroups[school].map(program => {
                        const key = `${school} — ${program}`;
                        return (
                          <button key={key} onClick={() => toggleSchool(key)}
                            className={`flex items-start gap-3 px-4 py-3 rounded-xl border text-sm text-left transition-all ${
                              selectedSchools.includes(key)
                                ? "border-pink-400 bg-pink-50 text-pink-600"
                                : "border-pink-100 bg-white text-slate-700 hover:border-pink-200"
                            }`}>
                            <span className={`mt-0.5 w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center text-xs ${
                              selectedSchools.includes(key) ? "border-pink-400 bg-pink-500 text-white" : "border-pink-200"
                            }`}>{selectedSchools.includes(key) ? "✓" : ""}</span>
                            <div className="text-xs text-slate-500">{program}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs text-slate-400 mb-2">Thêm trường khác:</p>
                <div className="flex gap-2">
                  <input type="text" placeholder="Tên trường — Ngành học..." value={customInput}
                    onChange={e => setCustomInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && addCustom()}
                    className={inp} />
                  <button onClick={addCustom} className="px-4 py-2.5 bg-white border border-pink-100 text-slate-500 rounded-xl hover:border-pink-200 text-sm">Thêm</button>
                </div>
              </div>

              {selectedSchools.length > 0 && (
                <div>
                  <p className="text-xs text-slate-400 mb-2">Đã chọn {selectedSchools.length} trường:</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedSchools.map(s => (
                      <span key={s} onClick={() => toggleSchool(s)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-50 border border-pink-200 text-pink-500 rounded-full text-xs cursor-pointer hover:bg-red-50 hover:border-red-200 hover:text-red-400 transition-all">
                        {s} <span>×</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center pt-2 border-t border-pink-50">
                <button onClick={() => searchPrograms(profile!)}
                  className="text-sm text-slate-400 hover:text-slate-700 transition-colors">↺ Tìm lại</button>
                <button onClick={handleActionPlan} disabled={!selectedSchools.length}
                  className={`px-8 py-3 rounded-xl font-bold text-sm transition-all ${
                    selectedSchools.length ? "btn-amber" : "bg-pink-50 text-slate-300 cursor-not-allowed"
                  }`}>
                  Tạo Action Plan ({selectedSchools.length}) →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
