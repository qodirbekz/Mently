"use client";

import type { LessonStep } from "@/lib/types";

interface LessonSidebarProps {
  lessonTitle: string;
  steps: LessonStep[];
  currentStep: number;
  busy: boolean;
  muted: boolean;
  onSelectStep: (index: number) => void;
  onToggleMute: () => void;
  onExit: () => void;
}

/**
 * The "BAR" — a slim left rail that shows the lesson title, overall progress,
 * and a clickable list of every step so the learner can jump around.
 */
export default function LessonSidebar({
  lessonTitle,
  steps,
  currentStep,
  busy,
  muted,
  onSelectStep,
  onToggleMute,
  onExit,
}: LessonSidebarProps) {
  const total = Math.max(steps.length, 1);
  const pct = Math.round((Math.min(currentStep + 1, total) / total) * 100);

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-slate-200 bg-white">
      {/* Brand + lesson title */}
      <div className="border-b border-slate-100 p-4">
        <button
          onClick={onExit}
          className="text-sm font-bold tracking-tight text-indigo-600 hover:text-indigo-500"
        >
          ← Mently
        </button>
        <h2 className="mt-2 line-clamp-3 text-sm font-semibold text-slate-900">
          {lessonTitle}
        </h2>

        {/* Compact progress */}
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[11px] text-slate-400">
            <span>
              Step {Math.min(currentStep + 1, total)} / {total}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Step list */}
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
        {steps.map((step, index) => {
          const isCurrent = index === currentStep;
          const isDone = index < currentStep;
          return (
            <button
              key={index}
              onClick={() => onSelectStep(index)}
              disabled={busy}
              className={[
                "flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left transition",
                isCurrent ? "bg-indigo-50" : "hover:bg-slate-100",
                busy ? "cursor-not-allowed opacity-60" : "",
              ].join(" ")}
            >
              <span
                className={[
                  "mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-semibold",
                  isDone
                    ? "bg-indigo-600 text-white"
                    : isCurrent
                      ? "bg-indigo-100 text-indigo-700 ring-2 ring-indigo-500"
                      : "bg-slate-200 text-slate-500",
                ].join(" ")}
              >
                {isDone ? "✓" : index + 1}
              </span>
              <span
                className={[
                  "line-clamp-2 text-sm",
                  isCurrent
                    ? "font-semibold text-slate-900"
                    : "text-slate-600",
                ].join(" ")}
              >
                {step.title}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Footer controls */}
      <div className="space-y-2 border-t border-slate-100 p-3">
        <button
          onClick={onToggleMute}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
          title="Toggle the (placeholder) tutor voice"
        >
          {muted ? "🔇 Voice off" : "🔊 Voice on"}
        </button>
        <button
          onClick={onExit}
          className="w-full rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-600"
        >
          Upload new material
        </button>
      </div>
    </aside>
  );
}
