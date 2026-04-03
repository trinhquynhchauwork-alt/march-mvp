"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace("/profile"); }, [router]);
  return (
    <div className="min-h-screen bg-[#FFF8FC] flex items-center justify-center">
      <div className="text-slate-400 text-sm">Đang tải...</div>
    </div>
  );
}
