"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import StreamingMarkdown from "@/components/StreamingMarkdown";
import { StudentProfile } from "@/lib/types";
import MarchLogo from "@/components/MarchLogo";

const CACHE_VERSION = "v5"; // bump when prompt changes

export default function ReflectionPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem("march_profile");
    if (!stored) { router.replace("/profile"); return; }
    const p = JSON.parse(stored) as StudentProfile;
    setProfile(p);

    // Restore cached result if available and version matches — don't re-generate
    const cached = sessionStorage.getItem("march_reflection");
    if (cached) {
      try {
        const { content: cachedContent, version } = JSON.parse(cached);
        if (cachedContent && version === CACHE_VERSION) {
          setContent(cachedContent);
          setDone(true);
          return;
        }
      } catch { /* fall through to generate */ }
    }

    startReflection(p);
    return () => { abortRef.current?.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startReflection = async (p: StudentProfile) => {
    setLoading(true);
    setContent("");
    setDone(false);
    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/reflect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p }),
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
      // Cache so back-navigation restores instead of re-generating
      sessionStorage.setItem("march_reflection", JSON.stringify({ content: fullContent, chosenRegion: null, version: CACHE_VERSION }));
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setContent((c) => c + "\n\n❌ Lỗi kết nối. Vui lòng thử lại.");
        setDone(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = () => {
    router.push("/shortlist");
  };

  const handleRegenerate = (p: StudentProfile) => {
    sessionStorage.removeItem("march_reflection");
    startReflection(p);
  };

  if (!profile)
    return (
      <div className="min-h-screen bg-[#FFF8FC] flex items-center justify-center">
        <div className="text-slate-400">Đang tải...</div>
      </div>
    );

  return (
    <div className="min-h-screen bg-[#FFF8FC] flex flex-col">
      {/* Header */}
      <div className="border-b border-pink-100 px-6 py-4 sticky top-0 bg-white/90 backdrop-blur z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <a href="/"><MarchLogo size="md" /></a>
          <div className="hidden sm:flex items-center gap-1 text-xs">
            {["Thu thập profile", "Phân tích", "Danh sách trường", "Action plan"].map((s, i) => (
              <span key={s} className="flex items-center gap-1">
                {i > 0 && <span className="text-slate-300">›</span>}
                <span className={i === 1 ? "text-pink-500 font-medium" : "text-slate-400"}>{s}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 md:px-6 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Title */}
          <div className="animate-fade-in">
            <div className="flex items-center gap-3 mb-2">
              <span className="step-badge">2</span>
              <h1 className="text-2xl font-bold text-slate-900">AI profile insight</h1>
            </div>
          </div>

          {/* Loading */}
          {loading && content === "" && (
            <div className="bg-white border border-pink-100 rounded-2xl p-8 text-center animate-fade-in shadow-sm">
              <div className="text-3xl mb-4">🔍</div>
              <p className="text-slate-700 font-medium">March đang đọc và phân tích profile...</p>
              <p className="text-slate-400 text-sm mt-2">Khoảng 20–40 giây</p>
              <div className="loading-dots flex justify-center gap-1 mt-4 text-pink-300">
                <span className="w-2 h-2 rounded-full bg-current" />
                <span className="w-2 h-2 rounded-full bg-current" />
                <span className="w-2 h-2 rounded-full bg-current" />
              </div>
            </div>
          )}

          {/* AI content */}
          {content && (
            <div className="bg-white border border-pink-100 rounded-2xl p-6 md:p-8 animate-fade-in shadow-sm">
              <StreamingMarkdown content={content} loading={loading} />
            </div>
          )}

          {/* Next step */}
          {done && (
            <div className="animate-fade-in space-y-4">
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-center gap-3">
                <span className="text-2xl">🎯</span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Tìm chương trình tại Đức & Hungary</p>
                  <p className="text-xs text-slate-500 mt-0.5">March sẽ tìm các chương trình phù hợp tại các trường đã được verify — bao gồm cơ hội học bổng DAAD & Stipendium Hungaricum.</p>
                </div>
              </div>
              <div className="flex justify-between items-center text-sm border-t border-pink-50 pt-4">
                <button onClick={() => router.push("/profile")} className="text-slate-400 hover:text-slate-700 transition-colors">
                  ← Sửa profile
                </button>
                <div className="flex gap-3 items-center">
                  <button onClick={() => handleRegenerate(profile!)} className="text-slate-400 hover:text-slate-700 transition-colors">
                    Phân tích lại ↺
                  </button>
                  <button onClick={handleConfirm} className="px-8 py-3 btn-amber font-bold rounded-xl transition-all hover:scale-105 text-sm">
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
