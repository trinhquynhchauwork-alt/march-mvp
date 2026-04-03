"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import StreamingMarkdown from "@/components/StreamingMarkdown";
import { StudentProfile, ActionPlanItem } from "@/lib/types";
import MarchLogo from "@/components/MarchLogo";

export default function ActionPlanPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [checklistItems, setChecklistItems] = useState<ActionPlanItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<ActionPlanItem["category"] | "all">("all");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const profileStored = sessionStorage.getItem("march_profile");
    const shortlistStored = sessionStorage.getItem("march_shortlist");

    if (!profileStored || !shortlistStored) {
      router.replace("/profile");
      return;
    }

    const p = JSON.parse(profileStored) as StudentProfile;
    const s = JSON.parse(shortlistStored) as { selectedSchools: string[] };
    setProfile(p);
    setSelectedSchools(s.selectedSchools || []);
    startActionPlan(p, s.selectedSchools || []);
    return () => { abortRef.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startActionPlan = async (p: StudentProfile, schools: string[]) => {
    setLoading(true);
    setContent("");
    setDone(false);
    setChecklistItems([]);
    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/action-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p, selectedSchools: schools }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) {
        setContent("❌ Không thể kết nối. Vui lòng thử lại.");
        setDone(true);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        fullContent += chunk;
        setContent(fullContent);
      }

      setDone(true);
      const items = parseChecklist(fullContent);
      setChecklistItems(items);

      const saved = sessionStorage.getItem("march_checklist");
      if (saved) {
        const savedItems = JSON.parse(saved) as ActionPlanItem[];
        setChecklistItems((current) =>
          current.map((item) => {
            const match = savedItems.find((s) => s.id === item.id);
            return match ? { ...item, completed: match.completed } : item;
          })
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setContent((c) => c + "\n\n❌ Lỗi kết nối. Vui lòng thử lại.");
        setDone(true);
      }
    } finally {
      setLoading(false);
    }
  };

  function parseChecklist(text: string): ActionPlanItem[] {
    const items: ActionPlanItem[] = [];
    let currentCategory: ActionPlanItem["category"] = "test";
    const lines = text.split("\n");

    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.includes("### tests") || lower.includes("### test")) {
        currentCategory = "test";
      } else if (lower.includes("### documents") || lower.includes("### document")) {
        currentCategory = "document";
      } else if (lower.includes("### applications") || lower.includes("### application")) {
        currentCategory = "application";
      } else if (lower.includes("### scholarships") || lower.includes("### scholarship")) {
        currentCategory = "scholarship";
      }

      const checkMatch = line.match(/^\s*-\s*\[[ x]\]\s*(.+)/i);
      if (checkMatch) {
        const completed = line.includes("[x]") || line.includes("[X]");
        items.push({
          id: `item-${items.length}-${Date.now()}`,
          month: "",
          category: currentCategory,
          task: checkMatch[1].trim(),
          completed,
        });
      }
    }

    return items;
  }

  const toggleItem = (id: string) => {
    setChecklistItems((items) => {
      const updated = items.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      );
      sessionStorage.setItem("march_checklist", JSON.stringify(updated));
      return updated;
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const progress =
    checklistItems.length > 0
      ? Math.round(
          (checklistItems.filter((i) => i.completed).length /
            checklistItems.length) *
            100
        )
      : 0;

  // Visual timeline phases
  function buildPhases(enrollmentYear: string) {
    const now = new Date();
    const enroll = new Date(`${enrollmentYear}-09-01`);
    const totalMs = enroll.getTime() - now.getTime();
    const totalMonths = Math.max(1, Math.round(totalMs / (1000 * 60 * 60 * 24 * 30)));
    const phases = [
      { label: "Ôn luyện", icon: "📚", months: Math.min(Math.ceil(totalMonths * 0.3), 4) },
      { label: "Thi chứng chỉ", icon: "📝", months: Math.min(Math.ceil(totalMonths * 0.2), 3) },
      { label: "Chuẩn bị hồ sơ", icon: "📄", months: Math.min(Math.ceil(totalMonths * 0.25), 4) },
      { label: "Nộp & Học bổng", icon: "🏛️", months: Math.min(Math.ceil(totalMonths * 0.25), 4) },
    ];
    // Normalize so total = totalMonths
    const sum = phases.reduce((a, p) => a + p.months, 0);
    return phases.map(p => ({ ...p, pct: Math.round((p.months / sum) * 100) }));
  }

  // Extract "3 việc cần làm ngay" section from content
  function parseUrgentActions(text: string): string[] {
    const lines = text.split("\n");
    const actions: string[] = [];
    let inUrgent = false;
    for (const line of lines) {
      if (line.toLowerCase().includes("việc cần làm ngay") || line.toLowerCase().includes("làm ngay")) {
        inUrgent = true; continue;
      }
      if (inUrgent && line.startsWith("#")) break;
      if (inUrgent) {
        const m = line.match(/^\s*[\d\-\*\.]+[\.\)]\s*(.+)/) || line.match(/^\s*-\s*(.+)/);
        if (m) actions.push(m[1].replace(/\*+/g, "").trim());
        if (actions.length >= 3) break;
      }
    }
    return actions;
  }

  const CATEGORY_LABELS: Record<ActionPlanItem["category"], string> = {
    test: "Thi cử",
    document: "Hồ sơ",
    application: "Apply",
    scholarship: "Học bổng",
  };

  const CATEGORY_ICONS: Record<ActionPlanItem["category"], string> = {
    test: "📝",
    document: "📄",
    application: "🏛️",
    scholarship: "🎓",
  };

  const filteredItems =
    activeCategory === "all"
      ? checklistItems
      : checklistItems.filter((i) => i.category === activeCategory);

  if (!profile)
    return (
      <div className="min-h-screen bg-[#FFF8FC] flex items-center justify-center">
        <div className="text-slate-400">Đang tải...</div>
      </div>
    );

  return (
    <div className="min-h-screen bg-[#FFF8FC] flex flex-col">
      {/* Header */}
      <div className="border-b border-pink-100 px-6 py-4 sticky top-0 bg-white/90 backdrop-blur z-10 print:hidden">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <a href="/"><MarchLogo size="md" /></a>
          {done && (
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-pink-100 text-slate-600 rounded-xl hover:border-pink-200 transition-colors text-sm font-medium"
            >
              🖨️ Lưu kế hoạch
              <span className="text-xs text-slate-400">(PDF)</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 px-4 md:px-6 py-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Title */}
          <div className="animate-fade-in space-y-4">
            <div className="flex items-center gap-3">
              <span className="step-badge">4</span>
              <h1 className="text-2xl font-bold text-slate-900">Action Plan cá nhân hóa</h1>
            </div>
            {selectedSchools.length > 0 && (
              <div className="flex flex-wrap gap-2 pl-11">
                {selectedSchools.map((s) => (
                  <span key={s} className="px-3 py-1 text-xs rounded-full bg-pink-50 border border-pink-200 text-pink-500">
                    {s}
                  </span>
                ))}
              </div>
            )}
            {/* Visual timeline bar */}
            {profile && (
              <div className="bg-white border border-pink-100 rounded-2xl p-5 shadow-sm">
                <div className="flex justify-between text-xs text-slate-400 mb-2">
                  <span>Hôm nay ({new Date().toLocaleDateString("vi-VN", { month: "short", year: "numeric" })})</span>
                  <span>Nhập học {profile.enrollmentYear}</span>
                </div>
                <div className="flex rounded-xl overflow-hidden h-8 gap-0.5">
                  {buildPhases(profile.enrollmentYear).map((ph, i) => (
                    <div
                      key={i}
                      style={{ width: `${ph.pct}%` }}
                      className={`flex items-center justify-center text-xs font-medium text-white transition-all ${
                        ["bg-pink-400", "bg-pink-500", "bg-blue-400", "bg-blue-500"][i]
                      }`}
                      title={`${ph.label} (~${ph.months} tháng)`}
                    >
                      <span className="hidden sm:inline">{ph.icon} {ph.label}</span>
                      <span className="sm:hidden">{ph.icon}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-4 mt-2 flex-wrap">
                  {buildPhases(profile.enrollmentYear).map((ph, i) => (
                    <span key={i} className="text-xs text-slate-400 flex items-center gap-1">
                      <span className={`w-2 h-2 rounded-full inline-block ${["bg-pink-400","bg-pink-500","bg-blue-400","bg-blue-500"][i]}`} />
                      {ph.label} (~{ph.months} tháng)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Loading state */}
          {loading && content === "" && (
            <div className="bg-white border border-pink-100 rounded-2xl p-8 text-center animate-fade-in shadow-sm">
              <div className="text-3xl mb-4">📅</div>
              <p className="text-slate-700 font-medium">March đang xây dựng kế hoạch...</p>
              <p className="text-slate-400 text-sm mt-2">Đang tìm deadline thực tế và xây dựng timeline cá nhân hóa</p>
              <div className="loading-dots flex justify-center gap-1 mt-4 text-pink-300">
                <span className="w-2 h-2 rounded-full bg-current" />
                <span className="w-2 h-2 rounded-full bg-current" />
                <span className="w-2 h-2 rounded-full bg-current" />
              </div>
            </div>
          )}

          {/* Main content */}
          {content && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Timeline (left) */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white border border-pink-100 rounded-2xl p-6 md:p-8 animate-fade-in shadow-sm">
                  <StreamingMarkdown content={content} loading={loading} />
                </div>
              </div>

              {/* Checklist sidebar (right) */}
              {done && checklistItems.length > 0 && (
                <div className="space-y-4 animate-fade-in print:hidden">
                  {/* Urgent actions */}
                  {parseUrgentActions(content).length > 0 && (
                    <div className="bg-pink-50 border border-pink-200 rounded-2xl p-5 shadow-sm">
                      <h3 className="font-bold text-pink-600 text-sm mb-3">⚡ Làm ngay trong 30 ngày</h3>
                      <ol className="space-y-2">
                        {parseUrgentActions(content).map((a, i) => (
                          <li key={i} className="flex gap-2 text-xs text-slate-700">
                            <span className="w-5 h-5 rounded-full bg-pink-500 text-white flex-shrink-0 flex items-center justify-center font-bold text-[10px]">{i + 1}</span>
                            <span>{a}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {/* Progress */}
                  <div className="bg-white border border-pink-100 rounded-2xl p-5 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-semibold text-slate-800 text-sm">Tiến độ tổng</h3>
                      <span className="text-pink-500 font-bold text-lg">{progress}%</span>
                    </div>
                    <div className="h-2 bg-pink-50 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-pink-400 to-blue-400 rounded-full transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                      {checklistItems.filter((i) => i.completed).length}/{checklistItems.length} việc đã xong
                    </p>
                  </div>

                  {/* Category filter */}
                  <div className="bg-white border border-pink-100 rounded-2xl p-5 shadow-sm">
                    <h3 className="font-semibold text-slate-800 text-sm mb-3">Checklist</h3>
                    <div className="flex flex-wrap gap-2 mb-4">
                      <button
                        onClick={() => setActiveCategory("all")}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          activeCategory === "all"
                            ? "bg-pink-500 text-white"
                            : "bg-white border border-pink-100 text-slate-500 hover:border-pink-200"
                        }`}
                      >
                        Tất cả ({checklistItems.length})
                      </button>
                      {(["test", "document", "application", "scholarship"] as const).map(
                        (cat) => {
                          const count = checklistItems.filter(
                            (i) => i.category === cat
                          ).length;
                          if (count === 0) return null;
                          return (
                            <button
                              key={cat}
                              onClick={() => setActiveCategory(cat)}
                              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                                activeCategory === cat
                                  ? "bg-pink-500 text-white"
                                  : "bg-white border border-pink-100 text-slate-500 hover:border-pink-200"
                              }`}
                            >
                              {CATEGORY_ICONS[cat]} {CATEGORY_LABELS[cat]} ({count})
                            </button>
                          );
                        }
                      )}
                    </div>

                    <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                      {filteredItems.map((item) => (
                        <label
                          key={item.id}
                          className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-pink-50/50 cursor-pointer group transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={() => toggleItem(item.id)}
                            className="mt-0.5 w-4 h-4 rounded border-pink-200 text-pink-500 focus:ring-pink-300 focus:ring-offset-0 cursor-pointer flex-shrink-0"
                          />
                          <span
                            className={`text-xs leading-relaxed transition-colors ${
                              item.completed
                                ? "line-through text-slate-300"
                                : "text-slate-600"
                            }`}
                          >
                            {item.task}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Nav */}
          {done && (
            <div className="flex justify-between items-center text-sm border-t border-pink-50 pt-4 print:hidden">
              <button
                onClick={() => router.push("/shortlist")}
                className="text-slate-400 hover:text-slate-700 transition-colors"
              >
                ← Danh sách trường
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => startActionPlan(profile!, selectedSchools)}
                  className="text-slate-400 hover:text-slate-700 transition-colors"
                >
                  ↺ Tạo lại
                </button>
                <button
                  onClick={handlePrint}
                  className="px-4 py-2 btn-amber font-bold rounded-xl text-sm"
                >
                  🖨️ Lưu PDF
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
