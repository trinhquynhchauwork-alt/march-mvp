interface ProgressBarProps {
  current: number;
  total: number;
  label?: string;
}

export default function ProgressBar({ current, total, label }: ProgressBarProps) {
  const percent = Math.round((current / total) * 100);
  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs text-slate-500">
          {label ?? `Bước ${current}/${total}`}
        </span>
        <span className="text-xs font-bold text-[#F59E0B]">{percent}%</span>
      </div>
      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${percent}%`,
            background: "linear-gradient(90deg, #F59E0B 0%, #FCD34D 100%)",
            boxShadow: "0 0 8px rgba(245,158,11,0.5)",
          }}
        />
      </div>
    </div>
  );
}
