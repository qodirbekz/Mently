"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardCommand } from "@/lib/types";

interface WhiteboardProps {
  commands: BoardCommand[];
  /** Delay between each element appearing, in ms (0.5-1s feels "live"). */
  revealDelayMs?: number;
}

/** Strip common LaTeX delimiters the model might add ($...$, \(...\), etc.). */
function cleanLatex(input: string): string {
  let t = input.trim();
  t = t.replace(/^\$\$([\s\S]*?)\$\$$/, "$1");
  t = t.replace(/^\$([\s\S]*?)\$$/, "$1");
  t = t.replace(/^\\\[([\s\S]*?)\\\]$/, "$1");
  t = t.replace(/^\\\(([\s\S]*?)\\\)$/, "$1");
  return t.trim();
}

/** Render a (possibly LaTeX) formula to an HTML string via KaTeX. */
function renderFormula(content: string): string {
  try {
    return katex.renderToString(cleanLatex(content), {
      displayMode: true,
      throwOnError: false, // fall back to a best-effort render instead of crashing
      output: "htmlAndMathml",
    });
  } catch {
    return content;
  }
}

/**
 * The whiteboard ("DESK"). Renders board commands as styled DOM blocks,
 * revealing them one at a time so it feels like the tutor is writing live.
 * Math is rendered with KaTeX; text uses a handwriting font.
 */
export default function Whiteboard({
  commands,
  revealDelayMs = 700,
}: WhiteboardProps) {
  const [visibleCount, setVisibleCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reveal commands one-by-one whenever the command list changes.
  useEffect(() => {
    setVisibleCount(0);
    if (commands.length === 0) return;

    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      setVisibleCount(count);
      if (count >= commands.length) clearInterval(timer);
    }, revealDelayMs);

    return () => clearInterval(timer);
  }, [commands, revealDelayMs]);

  // Build the list of currently-visible items. `clear_board` wipes everything
  // written before it, so we just reset the accumulator when we hit one.
  const items = useMemo(() => {
    let acc: { cmd: BoardCommand; key: number }[] = [];
    for (let i = 0; i < Math.min(visibleCount, commands.length); i++) {
      const cmd = commands[i];
      if (cmd.action === "clear_board") {
        acc = [];
        continue;
      }
      acc.push({ cmd, key: i });
    }
    return acc;
  }, [visibleCount, commands]);

  // Auto-scroll downward as the board fills, like a real lesson.
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [items]);

  return (
    <div className="board-surface relative h-full w-full overflow-hidden rounded-xl border border-slate-200 shadow-sm">
      <div ref={scrollRef} className="h-full overflow-y-auto px-7 py-6">
        {items.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            The whiteboard will fill in as the lesson begins…
          </div>
        ) : (
          <div className="space-y-3">
            {items.map(({ cmd, key }) => (
              <BoardBlock key={key} cmd={cmd} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Render a single board command as a styled block. */
function BoardBlock({ cmd }: { cmd: BoardCommand }) {
  switch (cmd.action) {
    case "write_heading":
      return (
        <h2 className="board-item font-hand text-4xl font-bold text-indigo-700">
          {cmd.content}
        </h2>
      );

    case "write_text":
      return (
        <p className="board-item font-board text-2xl leading-snug text-slate-800">
          {cmd.content}
        </p>
      );

    case "draw_formula":
      return (
        <div
          className="board-item board-formula text-teal-800"
          // KaTeX produces trusted markup from the model's formula string.
          dangerouslySetInnerHTML={{ __html: renderFormula(cmd.content) }}
        />
      );

    case "draw_bullet_list":
      return (
        <ul className="board-item space-y-1.5 pl-2">
          {cmd.items.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-2 font-board text-2xl leading-snug text-slate-700"
            >
              <span className="mt-1 text-indigo-500">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );

    default:
      return null;
  }
}
