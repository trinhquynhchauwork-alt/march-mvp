"use client";

interface Props {
  size?: "sm" | "md" | "lg";
}

export default function MarchLogo({ size = "md" }: Props) {
  const dim = size === "sm" ? 26 : size === "lg" ? 38 : 30;
  const textCls =
    size === "sm"
      ? "text-base tracking-tight"
      : size === "lg"
      ? "text-2xl tracking-tight"
      : "text-lg tracking-tight";

  return (
    <div className="flex items-center gap-2 select-none">
      {/* Mark */}
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Rounded square background — black */}
        <rect width="36" height="36" rx="10" fill="#0f0f0f" />
        {/* Arrow: diagonal line up-right */}
        <line x1="11" y1="25" x2="25" y2="11" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
        {/* Arrow head */}
        <polyline points="16,11 25,11 25,20" stroke="white" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>

      {/* Wordmark — all black */}
      <span className={`font-black text-slate-900 ${textCls}`}>
        March
      </span>
    </div>
  );
}
