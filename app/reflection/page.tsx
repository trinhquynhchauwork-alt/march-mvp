"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ProfileAnalysisResult from "@/components/ProfileAnalysisResult";
import { StudentProfile } from "@/lib/types";
import { FinalAnalysis } from "@/lib/agents/types";
import MarchLogo from "@/components/MarchLogo";

const ANALYSIS_CACHE_VERSION = "v3"; // bumped: force fresh after GPA + budget fix

export default function ReflectionPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [analysis, setAnalysis] = useState<FinalAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("march_profile");
    if (!stored) { router.replace("/profile"); return; }
    const p = JSON.parse(stored) as StudentProfile;
    setProfile(p);

    // ── Restore or start structured analysis ─────────────────────────────
    const cachedAnalysis = sessionStorage.getItem("march_analysis");
    if (cachedAnalysis) {
      try {
        const { data, version } = JSON.parse(cachedAnalysis);
        if (data && version === ANALYSIS_CACHE_VERSION) {
          setAnalysis(data);
          return;
        }
      } catch { /* fall through */ }
    }
    startAnalysis(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startAnalysis = async (p: StudentProfile) => {
    setAnalysisLoading(true);
    setAnalysisError(null);

    try {
      const res = await fetch("/api/analyze-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error ?? "Request failed");
      }

      const result = await res.json() as FinalAnalysis;
      setAnalysis(result);
      sessionStorage.setItem(
        "march_analysis",
        JSON.stringify({ data: result, version: ANALYSIS_CACHE_VERSION })
      );
    } catch (err) {
      console.error("[reflection] analysis error:", err);
      setAnalysisError((err as Error).message ?? "Không thể phân tích. Vui lòng thử lại.");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleRegenerate = (p: StudentProfile) => {
    sessionStorage.removeItem("march_analysis");
    startAnalysis(p);
  };

  if (!profile)
    return (
      <div className="min-h-screen bg-[#FFF8FC] flex items-center justify-center">
        <div className="text-slate-400">Đang tải...</div>
      </div>
    );

  const allDone = !analysisLoading;

  return (
    <div className="min-h-screen bg-[#FFF8FC] flex flex-col overflow-hidden">
      {/* Background orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="orb orb-lilac w-96 h-96 top-[-60px] left-[-80px] opacity-50" />
        <div className="orb orb-pink w-80 h-80 bottom-[10%] right-[-40px] opacity-40" style={{animationDelay:'-4s'}} />
        <div className="orb orb-blue w-64 h-64 top-[45%] left-[20%] opacity-30" style={{animationDelay:'-7s'}} />
      </div>

      {/* Header */}
      <div className="border-b border-pink-100 px-4 py-3 sticky top-0 bg-white/95 backdrop-blur z-10 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <a href="/"><MarchLogo size="sm" /></a>
            <button onClick={() => router.push("/profile")}
              className="text-xs text-slate-400 hover:text-slate-600 transition-colors">
              ← Sửa profile
            </button>
          </div>
          {/* Step indicator — compact for mobile */}
          <div className="flex items-center gap-1 text-[11px]">
            {[
              { n: "1", label: "Hồ sơ", done: true },
              { n: "2", label: "Phân tích", done: false, active: true },
              { n: "3", label: "Trường", done: false },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-0.5">
                <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full transition-all ${
                  s.active ? "bg-pink-500 text-white font-semibold" :
                  s.done ? "bg-pink-50 text-pink-400" : "text-slate-300"
                }`}>
                  {s.done ? <span>✓</span> : <span>{s.n}</span>}
                  <span>{s.label}</span>
                </div>
                {i < 2 && <span className="text-slate-200 text-[10px]">›</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 py-5 relative z-10">
        <div className="space-y-4">

          {/* Title */}
          <div className="animate-fade-in">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="step-badge">2</span>
              <h1 className="text-base font-bold text-slate-900">AI Profile Insight</h1>
            </div>
            <p className="text-xs text-slate-400 ml-9">Điểm mạnh, điểm yếu & cơ hội học bổng của bạn</p>
          </div>

          {/* ── Structured analysis loading ── */}
          {analysisLoading && !analysis && (
            <div className="bg-white/90 border border-pink-100 rounded-2xl p-7 text-center animate-fade-in shadow-sm">
              <div className="text-2xl mb-3">🔬</div>
              <p className="text-slate-700 font-semibold text-sm">March đang phân tích hồ sơ...</p>
              <p className="text-slate-400 text-xs mt-1">Thường mất 10–20 giây</p>
              <div className="loading-dots flex justify-center gap-1 mt-4 text-pink-300">
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
              </div>
            </div>
          )}

          {/* ── Analysis error ── */}
          {analysisError && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-600 animate-fade-in">
              ❌ {analysisError}
              <button
                onClick={() => startAnalysis(profile!)}
                className="ml-3 underline hover:text-red-800 transition-colors"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* ── Structured analysis result ── */}
          {analysis && <ProfileAnalysisResult analysis={analysis} />}

          {/* ── CTA ── */}
          {allDone && (
            <div className="animate-fade-in">
              <div className="bg-white/90 border border-pink-100 rounded-2xl p-4 shadow-sm">
                <p className="text-xs font-bold text-slate-900 mb-0.5">Tiếp theo: Tìm chương trình tại Đức</p>
                <p className="text-xs text-slate-500 leading-relaxed mb-3">
                  8–10 chương trình phù hợp + phân tích AI top 3 trường theo ưu tiên của bạn.
                </p>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleRegenerate(profile!)}
                    className="text-xs text-slate-400 hover:text-pink-500 transition-colors">
                    ↺ Phân tích lại
                  </button>
                  <button onClick={() => router.push("/shortlist")}
                    className="flex-1 py-2.5 btn-amber font-bold rounded-xl text-sm text-center">
                    Xem danh sách trường →
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
