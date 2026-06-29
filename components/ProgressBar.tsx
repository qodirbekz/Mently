interface ProgressBarProps {
  current: number; // 0-based index of the active step
  total: number;
}

export default function ProgressBar({ current, total }: ProgressBarProps) {
  const safeTotal = Math.max(total, 1);
  const completed = Math.min(current + 1, safeTotal);
  const pct = Math.round((completed / safeTotal) * 100);

  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
        <span>
          Step {Math.min(current + 1, safeTotal)} of {safeTotal}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-indigo-600 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
