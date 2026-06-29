"use client";

import { useEffect, useRef, useState } from "react";
import type { BoardCommand } from "@/lib/types";

interface WhiteboardProps {
  commands: BoardCommand[];
  /** Delay between each element appearing, in ms (0.5-1s feels "live"). */
  revealDelayMs?: number;
}

// Layout constants (in CSS pixels).
const PADDING = 28;
const LINE_HEIGHT = 26;
const HEADING_HEIGHT = 40;
const FORMULA_HEIGHT = 34;
const BLOCK_GAP = 16;

const COLORS = {
  bg: "#ffffff",
  text: "#1e293b", // slate-800
  heading: "#4f46e5", // indigo-600
  formula: "#0f766e", // teal-700
  bullet: "#334155", // slate-700
};

/**
 * Renders a list of board commands onto an HTML canvas, revealing them one at
 * a time so it feels like the tutor is writing live. The whole canvas is
 * redrawn from scratch on every reveal tick, which keeps the `clear_board`
 * command trivial to support.
 */
export default function Whiteboard({
  commands,
  revealDelayMs = 700,
}: WhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(0);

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

  // Draw whenever the visible portion changes.
  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleCount, commands]);

  // Redraw on resize so the board stays crisp and wrapped correctly.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
  ): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines.length > 0 ? lines : [""];
  }

  function draw() {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Size the canvas to its container at device-pixel resolution.
    const dpr = window.devicePixelRatio || 1;
    const width = container.clientWidth;
    const height = container.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const clearAll = () => {
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, width, height);
    };
    clearAll();

    const maxTextWidth = width - PADDING * 2;
    let y = PADDING;

    const drawLines = (
      lines: string[],
      x: number,
      lineHeight: number,
    ) => {
      for (const ln of lines) {
        ctx.fillText(ln, x, y);
        y += lineHeight;
      }
    };

    for (let i = 0; i < Math.min(visibleCount, commands.length); i++) {
      const cmd = commands[i];

      switch (cmd.action) {
        case "clear_board": {
          clearAll();
          y = PADDING;
          break;
        }
        case "write_heading": {
          ctx.fillStyle = COLORS.heading;
          ctx.font =
            "bold 24px ui-sans-serif, system-ui, -apple-system, sans-serif";
          ctx.textBaseline = "top";
          drawLines(wrapText(ctx, cmd.content, maxTextWidth), PADDING, HEADING_HEIGHT);
          y += BLOCK_GAP;
          break;
        }
        case "write_text": {
          ctx.fillStyle = COLORS.text;
          ctx.font = "18px ui-sans-serif, system-ui, -apple-system, sans-serif";
          ctx.textBaseline = "top";
          drawLines(wrapText(ctx, cmd.content, maxTextWidth), PADDING, LINE_HEIGHT);
          y += BLOCK_GAP;
          break;
        }
        case "draw_formula": {
          ctx.fillStyle = COLORS.formula;
          ctx.font = "20px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textBaseline = "top";
          drawLines(wrapText(ctx, cmd.content, maxTextWidth), PADDING, FORMULA_HEIGHT);
          y += BLOCK_GAP;
          break;
        }
        case "draw_bullet_list": {
          ctx.fillStyle = COLORS.bullet;
          ctx.font = "18px ui-sans-serif, system-ui, -apple-system, sans-serif";
          ctx.textBaseline = "top";
          for (const item of cmd.items) {
            const lines = wrapText(ctx, item, maxTextWidth - 20);
            // bullet glyph on the first line, hanging indent on the rest
            ctx.fillText("•", PADDING, y);
            lines.forEach((ln, idx) => {
              ctx.fillText(ln, PADDING + 20, y);
              if (idx < lines.length - 1) y += LINE_HEIGHT;
            });
            y += LINE_HEIGHT;
          }
          y += BLOCK_GAP;
          break;
        }
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {commands.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-400">
          The whiteboard will fill in as the lesson begins…
        </div>
      )}
    </div>
  );
}
