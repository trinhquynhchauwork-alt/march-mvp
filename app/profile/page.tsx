"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  StudentProfile,
  PRIORITY_OPTIONS,
  COMMON_FIELDS,
  LEVEL_LABELS,
  DEGREE_LABELS,
} from "@/lib/types";
import MarchLogo from "@/components/MarchLogo";

const emptyProfile: StudentProfile = {
  currentLevel: "grade12",
  targetDegree: "bachelor",
  gpa: "",
  gpaScale: "4.0",
  englishProficiency: "ielts",
  englishScore: "",
  englishTestDate: "",
  certifications: "",
  annualBudget: "",
  fieldsOfInterest: [],
  extracurriculars: "",
  priorities: [],
  enrollmentYear: String(new Date().getFullYear() + 1),
  cvText: "",
};

function isEnglishExpired(testDate: string): boolean {
  if (!testDate) return false;
  const [mm, yyyy] = testDate.split("/");
  if (!mm || !yyyy) return false;
  const tested = new Date(Number(yyyy), Number(mm) - 1);
  const now = new Date();
  const months = (now.getFullYear() - tested.getFullYear()) * 12 + (now.getMonth() - tested.getMonth());
  return months > 24;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile>(() => {
    if (typeof window === "undefined") return emptyProfile;
    try {
      const saved = sessionStorage.getItem("march_profile");
      return saved ? { ...emptyProfile, ...JSON.parse(saved) } : emptyProfile;
    } catch { return emptyProfile; }
  });
  const [customField, setCustomField] = useState("");

  const [cvOpen, setCvOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const saved = sessionStorage.getItem("march_profile");
      return saved ? !!JSON.parse(saved)?.cvText : false;
    } catch { return false; }
  });
  const [cvLoading, setCvLoading] = useState(false);
  const [cvAnalyzing, setCvAnalyzing] = useState(false);
  const [cvError, setCvError] = useState("");
  const [cvFileName, setCvFileName] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const saved = sessionStorage.getItem("march_profile");
      const p = saved ? JSON.parse(saved) : null;
      return p?.cvText ? "CV đã lưu" : "";
    } catch { return ""; }
  });
  const [cvDetected, setCvDetected] = useState<Set<string>>(new Set());
  const [cvAnalyzed, setCvAnalyzed] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);

  const update = <K extends keyof StudentProfile>(k: K, v: StudentProfile[K]) =>
    setProfile((p) => ({ ...p, [k]: v }));

  const toggleArr = <K extends keyof StudentProfile>(k: K, val: string) => {
    const arr = (profile[k] as string[]) ?? [];
    update(k, (arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]) as StudentProfile[K]);
  };

  const togglePriority = (val: string) => {
    setProfile((p) => {
      if (p.priorities.includes(val)) return { ...p, priorities: p.priorities.filter((x) => x !== val) };
      if (p.priorities.length >= 3) return p;
      return { ...p, priorities: [...p.priorities, val] };
    });
  };

  const toggleSection = (name: string) =>
    setExpandedSections((s) => { const n = new Set(s); n.has(name) ? n.delete(name) : n.add(name); return n; });

  const isCollapsed = (keys: string[]) =>
    cvAnalyzed && keys.every((k) => cvDetected.has(k)) && !expandedSections.has(keys[0]);

  const extractFromCv = async (text: string) => {
    setCvAnalyzing(true);
    try {
      const res = await fetch("/api/extract-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvText: text }),
      });
      const { extracted } = await res.json();
      const detected = new Set<string>();
      const updates: Partial<StudentProfile> = {};
      for (const [key, val] of Object.entries(extracted ?? {})) {
        if (val !== null && val !== undefined && val !== "" && (!Array.isArray(val) || val.length > 0)) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (updates as any)[key] = val;
          detected.add(key);
        }
      }

      if (updates.currentLevel === "graduated" || updates.currentLevel === "undergrad") {
        if (!updates.targetDegree || updates.targetDegree === "bachelor") {
          updates.targetDegree = "master";
          detected.add("targetDegree");
        }
      }

      // Normalize gpaScale: AI sometimes returns "4" instead of "4.0"
      if (updates.gpaScale === "4" as string) updates.gpaScale = "4.0";

      if (updates.gpa && updates.gpaScale) {
        const gpaNum = parseFloat(updates.gpa as string);
        const scale = updates.gpaScale as string;
        if (
          (scale === "4.0" && gpaNum > 4.0) ||
          (scale === "10" && gpaNum > 10) ||
          (scale === "100" && gpaNum > 100)
        ) {
          updates.gpaScale = "other";
        }
      }

      setProfile((p) => ({ ...p, ...updates }));
      setCvDetected(detected);
      setCvAnalyzed(true);
    } catch {
      setCvAnalyzed(true);
    } finally {
      setCvAnalyzing(false);
    }
  };

  const handleFileRead = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCvError("");
    setCvLoading(true);
    setCvFileName(file.name);
    // Reset all profile fields to empty before extracting from new CV
    // Keep only enrollmentYear (user preference, not from CV)
    setProfile(p => ({ ...emptyProfile, enrollmentYear: p.enrollmentYear }));
    setCvDetected(new Set());
    setCvAnalyzed(false);
    // Invalidate AI summary cache so it regenerates with new CV
    sessionStorage.removeItem("march_reflection");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/parse-cv", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || json.error) {
        setCvError(json.error || "Lỗi đọc file.");
        setCvFileName("");
        setCvLoading(false);
      } else {
        setProfile(p => ({ ...p, cvText: json.text as string }));
        setCvLoading(false);
        await extractFromCv(json.text as string);
      }
    } catch {
      setCvError("Lỗi kết nối. Thử lại.");
      setCvFileName("");
      setCvLoading(false);
    }
  };

  const canSubmit = (): boolean =>
    !!profile.annualBudget &&
    (!!profile.cvText || (!!profile.gpa && profile.fieldsOfInterest.length > 0));

  const handleSubmit = () => {
    if (!canSubmit()) return;
    const finalProfile = customField.trim()
      ? { ...profile, fieldsOfInterest: profile.fieldsOfInterest.includes(customField.trim()) ? profile.fieldsOfInterest : [...profile.fieldsOfInterest, customField.trim()] }
      : profile;
    sessionStorage.setItem("march_profile", JSON.stringify(finalProfile));
    // Always regenerate AI summary with latest profile
    sessionStorage.removeItem("march_reflection");
    sessionStorage.removeItem("march_analysis"); // force fresh analysis on every submit
    router.push("/reflection");
  };

  const expired = isEnglishExpired(profile.englishTestDate);

  // Style helpers
  const chip = (active: boolean) =>
    `cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
      active
        ? "border-pink-400 bg-pink-50 text-pink-600"
        : "border-pink-100 bg-white text-slate-600 hover:border-pink-200 hover:text-slate-900"
    }`;
  const inp = "w-full bg-white border border-pink-100 rounded-xl px-4 py-2.5 text-slate-800 placeholder-slate-300 focus:outline-none focus:border-pink-300 focus:ring-1 focus:ring-pink-100 transition-all text-sm";
  const lbl = "block text-sm font-bold text-slate-700 mb-4";
  const sec = "bg-white/90 backdrop-blur-sm border border-pink-100 rounded-2xl p-5 md:p-6 shadow-sm space-y-4 lift-card";

  const CollapsedCard = ({ sectionKey, title, summary }: { sectionKey: string; title: string; summary: string }) => (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <span className="flex-shrink-0 w-5 h-5 rounded-full bg-pink-500 text-white flex items-center justify-center text-[10px] font-bold">✓</span>
        <div className="min-w-0">
          <span className="text-xs text-pink-500 font-semibold">{title} · từ CV</span>
          <p className="text-sm text-slate-700 truncate mt-0.5">{summary}</p>
        </div>
      </div>
      <button
        onClick={() => toggleSection(sectionKey)}
        className="flex-shrink-0 text-xs text-slate-400 hover:text-pink-500 border border-pink-100 rounded-lg px-2.5 py-1 transition-colors"
      >
        Sửa
      </button>
    </div>
  );

  const academicCollapsed = isCollapsed(["currentLevel", "targetDegree", "gpa"]);
  const englishCollapsed = isCollapsed(["englishProficiency", "englishScore"]);
  const fieldsCollapsed = isCollapsed(["fieldsOfInterest"]);
  const activitiesCollapsed = isCollapsed(["extracurriculars"]);

  return (
    <div className="min-h-screen bg-[#FFF8FC] flex flex-col overflow-hidden">
      {/* Background orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="orb orb-pink w-96 h-96 top-[-80px] right-[-60px] opacity-60" />
        <div className="orb orb-blue w-72 h-72 bottom-[10%] left-[-40px] opacity-50" style={{animationDelay:'-4s'}} />
        <div className="orb orb-lilac w-64 h-64 top-[40%] right-[10%] opacity-40" style={{animationDelay:'-2s'}} />
      </div>

      {/* Header */}
      <div className="border-b border-pink-100 px-6 py-4 sticky top-0 bg-white/90 backdrop-blur z-20 shadow-sm">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <a href="/"><MarchLogo size="md" /></a>
          <button
            onClick={() => {
              sessionStorage.clear();
              setProfile(emptyProfile);
              setCvFileName("");
              setCvDetected(new Set());
              setCvAnalyzed(false);
              setCvOpen(false);
              setCustomField("");
            }}
            className="text-xs text-slate-400 hover:text-red-400 transition-colors"
          >
            ↺ Bắt đầu lại
          </button>
        </div>
      </div>

      <div className="flex-1 px-4 md:px-6 py-8 relative z-10">
        <div className="max-w-2xl mx-auto space-y-4">

          {/* ── Page intro ── */}
          <div className="pb-2">
            <div className="flex items-center gap-3 mb-1">
              <span className="step-badge">1</span>
              <h1 className="text-xl font-bold text-slate-900">Hồ sơ du học</h1>
            </div>
            <p className="text-sm text-slate-400 ml-11">
              Kể cho March nghe về bạn — March sẽ phân tích và tìm trường phù hợp nhất
            </p>
          </div>

          {/* ── CV Upload ── */}
          <div className="animate-fade-in stagger-1 bg-white/90 backdrop-blur-sm border border-pink-100 rounded-2xl p-5 md:p-6 shadow-sm lift-card">
            <button onClick={() => setCvOpen((o) => !o)} className="w-full flex items-center justify-between group">
              <div className="flex items-center gap-2">
                <span className="text-base">📄</span>
                <span className="text-sm font-semibold text-slate-700 group-hover:text-slate-900 transition-colors">
                  Có CV? Upload để March tự điền form
                </span>
                <span className="text-xs text-slate-400 border border-pink-100 rounded-full px-2 py-0.5">Tùy chọn</span>
              </div>
              {profile.cvText ? (
                <span className="text-xs text-pink-500 font-semibold">✓ Đã upload</span>
              ) : (
                <span className="text-slate-400 text-sm">{cvOpen ? "▲" : "▼"}</span>
              )}
            </button>

            {(cvOpen || profile.cvText) && (
              <div className="mt-3 space-y-2">
                <div
                  onClick={() => !cvLoading && !cvAnalyzing && fileRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all ${
                    profile.cvText ? "border-pink-300 bg-pink-50"
                    : cvLoading || cvAnalyzing ? "border-pink-100 cursor-wait"
                    : "border-pink-100 hover:border-pink-200"
                  }`}
                >
                  {cvLoading ? (
                    <><div className="text-xl mb-1">⏳</div><p className="text-slate-500 text-sm">Đang đọc CV...</p></>
                  ) : cvAnalyzing ? (
                    <><div className="text-xl mb-1">🔍</div><p className="text-slate-500 text-sm">Đang phân tích và tự điền form...</p></>
                  ) : profile.cvText ? (
                    <>
                      <p className="text-pink-500 text-sm font-semibold">{cvFileName}</p>
                      <p className="text-slate-400 text-xs mt-1">
                        {profile.cvText.length.toLocaleString()} ký tự
                        {cvDetected.size > 0 && ` · Đã trích được ${cvDetected.size} trường thông tin`}
                        {" · Click để đổi file"}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-slate-500 text-sm font-medium">Click hoặc kéo thả CV vào đây</p>
                      <p className="text-slate-400 text-xs mt-1">Hỗ trợ .pdf và .txt</p>
                    </>
                  )}
                </div>
                {profile.cvText && !cvLoading && !cvAnalyzing && (
                  <button
                    onClick={() => {
                      setProfile(p => ({ ...emptyProfile, enrollmentYear: p.enrollmentYear }));
                      setCvFileName("");
                      setCvDetected(new Set());
                      setCvAnalyzed(false);
                      setCvOpen(false);
                      sessionStorage.removeItem("march_reflection");
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                    className="text-xs text-slate-400 hover:text-red-400 transition-colors"
                  >
                    × Xóa CV
                  </button>
                )}
                {cvError && <p className="text-red-400 text-xs">⚠️ {cvError}</p>}
              </div>
            )}
            <input ref={fileRef} type="file" accept=".pdf,.txt" className="hidden" onChange={handleFileRead} />
          </div>

          {/* ── Banner hướng dẫn sau khi upload CV ── */}
          {cvAnalyzed && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3.5">
              <span className="text-lg mt-0.5">📋</span>
              <div>
                <p className="text-sm font-semibold text-amber-800">Kiểm tra lại thông tin bên dưới</p>
                <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                  March đã tự điền những gì đọc được từ CV. Hãy <strong>xem lại từng mục</strong>, sửa nếu sai, và <strong>điền thêm những trường còn trống</strong> — đặc biệt là Budget và Ngành quan tâm — trước khi bấm Phân tích.
                </p>
              </div>
            </div>
          )}

          {/* ── 1. Học vấn ── */}
          <div className={`${sec} animate-fade-in stagger-2`}>
            {academicCollapsed ? (
              <CollapsedCard
                sectionKey="currentLevel"
                title="Học vấn"
                summary={`${LEVEL_LABELS[profile.currentLevel]} · ${DEGREE_LABELS[profile.targetDegree]} · GPA ${profile.gpa}/${profile.gpaScale}`}
              />
            ) : (
              <>
                <p className={lbl}>🎓 Học vấn</p>
                <div>
                  <p className="text-xs text-slate-500 mb-2">Cấp học hiện tại</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ["grade10", "Lớp 10"],
                      ["grade11", "Lớp 11"],
                      ["grade12", "Lớp 12"],
                      ["undergrad", "Chưa tốt nghiệp ĐH"],
                      ["graduated", "Đã tốt nghiệp ĐH"],
                    ] as const).map(([v, l]) => (
                      <button key={v} onClick={() => update("currentLevel", v)} className={chip(profile.currentLevel === v)}>{l}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-2">Bằng cấp mục tiêu</p>
                  <div className="grid grid-cols-2 gap-2">
                    {([["bachelor", "Cử nhân (Bachelor)"], ["master", "Thạc sĩ (Master)"]] as const)
                      .map(([v, l]) => <button key={v} onClick={() => update("targetDegree", v)} className={chip(profile.targetDegree === v)}>{l}</button>)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-2 block">GPA hiện tại</label>
                    <input type="number" step="0.01" placeholder="3.5" value={profile.gpa}
                      onChange={(e) => update("gpa", e.target.value)} className={inp} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-2 block">Thang điểm</label>
                    <select value={profile.gpaScale} onChange={(e) => update("gpaScale", e.target.value)} className={inp}>
                      <option value="4.0">4.0</option>
                      <option value="10">10</option>
                      <option value="100">100</option>
                      <option value="other">Khác</option>
                    </select>
                  </div>
                </div>
                {profile.gpaScale === "other" && (
                  <div>
                    <label className="text-xs text-slate-500 mb-2 block">Điền thang điểm của bạn (VD: 85/120)</label>
                    <input type="text" placeholder="VD: 85/120 hoặc 3.7/5.0"
                      value={profile.gpa}
                      onChange={(e) => update("gpa", e.target.value)}
                      className={inp} />
                    <p className="text-xs text-slate-400 mt-1">Điền điểm/thang, VD: 85/120</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── 2. Tiếng Anh ── */}
          <div className={`${sec} animate-fade-in stagger-3`}>
            {englishCollapsed ? (
              <CollapsedCard
                sectionKey="englishProficiency"
                title="Tiếng Anh"
                summary={`${profile.englishProficiency === "none" ? "Chưa thi" : profile.englishProficiency.toUpperCase()} ${profile.englishScore}${profile.englishTestDate ? ` · tháng ${profile.englishTestDate}` : ""}${profile.certifications ? ` · ${profile.certifications}` : ""}`}
              />
            ) : (
              <>
                <p className={lbl}>🌐 Tiếng Anh</p>
                <div className="grid grid-cols-3 gap-2">
                  {(["ielts", "toefl", "none"] as const).map((v) => (
                    <button key={v} onClick={() => update("englishProficiency", v)} className={chip(profile.englishProficiency === v)}>
                      {v === "none" ? "Chưa thi" : v.toUpperCase()}
                    </button>
                  ))}
                </div>
                {profile.englishProficiency !== "none" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-500 mb-2 block">
                        Điểm {profile.englishProficiency === "ielts" ? "(0–9)" : "(0–120)"}
                      </label>
                      <input type="number" step="0.5" placeholder={profile.englishProficiency === "ielts" ? "6.5" : "90"}
                        value={profile.englishScore} onChange={(e) => update("englishScore", e.target.value)} className={inp} />
                    </div>
                    <div>
                      <label className="text-xs text-slate-500 mb-2 block">Ngày thi (MM/YYYY)</label>
                      <input type="text" placeholder="03/2024" maxLength={7}
                        value={profile.englishTestDate} onChange={(e) => update("englishTestDate", e.target.value)} className={inp} />
                    </div>
                  </div>
                )}
                {expired && (
                  <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-600">
                    <span>⚠️</span>
                    <span>Bằng {profile.englishProficiency.toUpperCase()} thi tháng {profile.englishTestDate} có thể đã hết hiệu lực (hầu hết trường yêu cầu trong vòng 2 năm). March sẽ ghi chú điều này.</span>
                  </div>
                )}
                <div>
                  <label className="text-xs text-slate-500 mb-2 block">Chứng chỉ khác <span className="text-slate-300 normal-case font-normal">(tùy chọn)</span></label>
                  <input type="text" placeholder="GMAT 720, GRE 320, SAT 1450, CFA Level 1, TOEIC 900..."
                    value={profile.certifications} onChange={(e) => update("certifications", e.target.value)} className={inp} />
                  <p className="text-xs text-slate-400 mt-1.5">Điền tên + điểm, cách nhau bằng dấu phẩy</p>
                </div>
              </>
            )}
          </div>

          {/* ── 3. Tài chính & ưu tiên ── */}
          <div className={`${sec} animate-fade-in stagger-4`}>
            <p className={lbl}>💰 Tài chính & ưu tiên</p>

            <div>
              <label className="text-xs text-slate-500 mb-2 block">
                Budget mỗi năm <span className="text-slate-300">(học phí + sinh hoạt, VND)</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  placeholder="300000000"
                  min="0"
                  step="1000000"
                  value={profile.annualBudget}
                  onChange={(e) => update("annualBudget", e.target.value)}
                  className={inp + " pr-14"}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium pointer-events-none">₫</span>
              </div>
              {profile.annualBudget && !isNaN(Number(profile.annualBudget)) && (() => {
                const vnd = Number(profile.annualBudget);
                const eur = Math.round(vnd / 26_000);
                return (
                  <p className="text-xs text-slate-400 mt-1.5">
                    {vnd.toLocaleString("vi-VN")} VND/năm ≈ <strong className="text-slate-600">€{eur.toLocaleString("de-DE")}/năm</strong>
                    {eur < 3000 && " · Nên nhắm học bổng toàn phần (DAAD)"}
                    {eur >= 3000 && eur < 12000 && " · Phù hợp trường công lập Đức (miễn học phí)"}
                    {eur >= 12000 && " · Đủ cho trường tư tại Đức (Frankfurt School, ESMT)"}
                  </p>
                );
              })()}
            </div>

            {/* Fields of interest */}
            {fieldsCollapsed ? (
              <div className="space-y-2">
                <CollapsedCard
                  sectionKey="fieldsOfInterest"
                  title="Ngành quan tâm"
                  summary={profile.fieldsOfInterest.join(", ")}
                />
                {profile.fieldsOfInterest.filter(f => !COMMON_FIELDS.includes(f)).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {profile.fieldsOfInterest.filter(f => !COMMON_FIELDS.includes(f)).map(f => (
                      <button key={f} onClick={() => toggleArr("fieldsOfInterest", f)}
                        className="px-3 py-1.5 rounded-full text-xs font-bold bg-pink-500 text-white flex items-center gap-1">
                        {f} <span className="opacity-70">×</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input type="text" placeholder="Thêm ngành khác..." value={customField}
                    onChange={(e) => setCustomField(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && customField.trim()) { toggleArr("fieldsOfInterest", customField.trim()); setCustomField(""); } }}
                    className={inp + " flex-1"} />
                  <button onClick={() => { if (customField.trim()) { toggleArr("fieldsOfInterest", customField.trim()); setCustomField(""); } }}
                    className="px-3 py-2 bg-white border border-pink-100 text-slate-600 rounded-xl hover:border-pink-200 text-sm">Thêm</button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs text-slate-500 mb-2">Ngành quan tâm <span className="text-slate-300">(chọn một hoặc nhiều)</span></p>
                <div className="flex flex-wrap gap-2">
                  {COMMON_FIELDS.map((f) => (
                    <button key={f} onClick={() => toggleArr("fieldsOfInterest", f)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                        profile.fieldsOfInterest.includes(f)
                          ? "bg-pink-500 text-white font-bold"
                          : "bg-white border border-pink-100 text-slate-600 hover:border-pink-200"
                      }`}>{f}</button>
                  ))}
                  {profile.fieldsOfInterest.filter(f => !COMMON_FIELDS.includes(f)).map((f) => (
                    <button key={f} onClick={() => toggleArr("fieldsOfInterest", f)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold bg-pink-500 text-white flex items-center gap-1">
                      {f} <span className="opacity-70">×</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <input type="text" placeholder="Ngành khác..." value={customField}
                    onChange={(e) => setCustomField(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && customField.trim()) { toggleArr("fieldsOfInterest", customField.trim()); setCustomField(""); } }}
                    className={inp + " flex-1"} />
                  <button onClick={() => { if (customField.trim()) { toggleArr("fieldsOfInterest", customField.trim()); setCustomField(""); } }}
                    className="px-3 py-2 bg-white border border-pink-100 text-slate-600 rounded-xl hover:border-pink-200 text-sm">Thêm</button>
                </div>
              </div>
            )}

            {/* Priorities */}
            <div>
              <p className="text-xs text-slate-500 mb-2">Ưu tiên cá nhân <span className="text-slate-300">(chọn tối đa 3)</span></p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PRIORITY_OPTIONS.map(({ value, label }) => {
                  const selected = profile.priorities.includes(value);
                  const disabled = !selected && profile.priorities.length >= 3;
                  return (
                    <button key={value} onClick={() => !disabled && togglePriority(value)}
                      className={`text-left px-4 py-2.5 rounded-xl border text-sm transition-all ${
                        selected ? "border-pink-400 bg-pink-50 text-pink-600 font-semibold"
                        : disabled ? "border-pink-50 text-slate-300 cursor-not-allowed"
                        : "border-pink-100 bg-white text-slate-600 hover:border-pink-200"
                      }`}>
                      {selected && <span className="mr-1.5">✓</span>}{label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Enrollment year */}
            <div className="max-w-[160px]">
              <label className="text-xs text-slate-500 mb-2 block">Năm dự kiến nhập học</label>
              <select value={profile.enrollmentYear} onChange={(e) => update("enrollmentYear", e.target.value)} className={inp}>
                {[0, 1, 2, 3].map((o) => { const y = new Date().getFullYear() + o; return <option key={y} value={y}>{y}</option>; })}
              </select>
            </div>
          </div>

          {/* ── 4. Hoạt động ── */}
          <div className={`${sec} animate-fade-in stagger-5`}>
            {activitiesCollapsed ? (
              <CollapsedCard
                sectionKey="extracurriculars"
                title="Hoạt động"
                summary={profile.extracurriculars.slice(0, 120) + (profile.extracurriculars.length > 120 ? "..." : "")}
              />
            ) : (
              <>
                <p className={lbl}>🏆 Hoạt động & thành tích <span className="text-slate-400 normal-case font-normal text-xs">(tùy chọn)</span></p>
                <textarea rows={5} placeholder={`Ví dụ:\n- Captain đội robotics, top 3 toàn quốc\n- Tình nguyện viên dạy học 2 năm\n- Freelance developer, 5 dự án thực tế\n- Giải nhì học sinh giỏi Toán tỉnh\n- Thực tập tại công ty ABC (6 tháng)`}
                  value={profile.extracurriculars} onChange={(e) => update("extracurriculars", e.target.value)}
                  className={inp + " resize-none"} />
              </>
            )}
          </div>

          {/* Submit */}
          <div className="pb-12 space-y-3">
            <button onClick={handleSubmit} disabled={!canSubmit()}
              className={`w-full py-4 rounded-2xl font-black text-base transition-all ${
                canSubmit() ? "btn-amber" : "bg-pink-50 text-slate-300 cursor-not-allowed"
              }`}>
              {canSubmit() ? "Phân tích profile →" : "Phân tích ngay →"}
            </button>
            {!canSubmit() ? (
              <p className="text-center text-xs text-slate-400">
                Cần điền: GPA + budget + ít nhất 1 ngành — hoặc upload CV + điền budget
              </p>
            ) : (
              <p className="text-center text-xs text-slate-400">
                March sẽ phân tích hồ sơ và tìm chương trình phù hợp nhất
              </p>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
