"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import ChatPanel from "@/components/ChatPanel";
import LessonSidebar from "@/components/LessonSidebar";
import Whiteboard from "@/components/Whiteboard";
import { speak, stopSpeaking } from "@/lib/tts";
import type {
  BoardCommand,
  ChatMessage,
  LessonStepResponse,
  StoredSession,
} from "@/lib/types";

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export default function SessionPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [session, setSession] = useState<StoredSession | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [boardCommands, setBoardCommands] = useState<BoardCommand[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);

  // Caches so navigating back to a step doesn't re-call Gemini or duplicate
  // chat messages.
  const stepCache = useRef<Record<number, LessonStepResponse>>({});
  const messagedSteps = useRef<Set<number>>(new Set());
  const initialized = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // --- Load the stored session from localStorage on mount ------------------
  useEffect(() => {
    if (!id) return;
    const raw = localStorage.getItem(`tutor-session-${id}`);
    if (!raw) {
      setNotFound(true);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as StoredSession;
      setSession(parsed);
      const savedProgress = Number(
        localStorage.getItem(`tutor-progress-${id}`) ?? "0",
      );
      const clamped = Math.min(
        Math.max(0, savedProgress),
        Math.max(0, parsed.plan.steps.length - 1),
      );
      setCurrentStep(clamped);
    } catch {
      setNotFound(true);
    }
  }, [id]);

  const addMessage = useCallback((role: ChatMessage["role"], content: string) => {
    setMessages((prev) => [...prev, { id: makeId(), role, content }]);
  }, []);

  // --- Fetch (or replay) the content for a given step ----------------------
  const ensureStepLoaded = useCallback(
    async (index: number) => {
      if (!session) return;
      const step = session.plan.steps[index];
      if (!step) return;

      // Replay from cache if we've already generated this step.
      const cached = stepCache.current[index];
      if (cached) {
        setBoardCommands(cached.boardCommands);
        if (!messagedSteps.current.has(index)) {
          messagedSteps.current.add(index);
          addMessage("tutor", cached.explanation);
        }
        if (!mutedRef.current) {
          stopSpeaking();
          speak(cached.explanation);
        }
        return;
      }

      setBusy(true);
      try {
        const res = await fetch("/api/lesson-step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            material: session.material,
            lessonTitle: session.plan.title,
            step,
            stepNumber: index + 1,
            totalSteps: session.plan.steps.length,
          }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as
            | { error?: string }
            | null;
          throw new Error(body?.error ?? `Failed (${res.status}).`);
        }
        const data = (await res.json()) as LessonStepResponse;
        stepCache.current[index] = data;
        setBoardCommands(data.boardCommands);
        if (!messagedSteps.current.has(index)) {
          messagedSteps.current.add(index);
          addMessage("tutor", data.explanation);
        }
        if (!mutedRef.current) {
          stopSpeaking();
          speak(data.explanation);
        }
      } catch (err) {
        addMessage(
          "tutor",
          `Sorry — I couldn't load this step. ${
            err instanceof Error ? err.message : ""
          }`,
        );
      } finally {
        setBusy(false);
      }
    },
    [session, addMessage],
  );

  // Kick off the first step once the session is available.
  useEffect(() => {
    if (session && !initialized.current) {
      initialized.current = true;
      void ensureStepLoaded(currentStep);
    }
  }, [session, currentStep, ensureStepLoaded]);

  // Stop any speech when leaving the page.
  useEffect(() => () => stopSpeaking(), []);

  function goToStep(index: number) {
    if (!session || busy) return;
    const total = session.plan.steps.length;
    if (index < 0 || index >= total) return;
    setCurrentStep(index);
    localStorage.setItem(`tutor-progress-${id}`, String(index));
    void ensureStepLoaded(index);
  }

  async function handleAsk(question: string) {
    if (!session) return;
    addMessage("user", question);
    setBusy(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          material: session.material,
          lessonTitle: session.plan.title,
          currentStepTitle: session.plan.steps[currentStep]?.title ?? "",
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(body?.error ?? `Failed (${res.status}).`);
      }
      const { answer } = (await res.json()) as { answer: string };
      addMessage("tutor", answer);
      if (!mutedRef.current) {
        stopSpeaking();
        speak(answer);
      }
    } catch (err) {
      addMessage(
        "tutor",
        `Sorry — I couldn't answer that. ${
          err instanceof Error ? err.message : ""
        }`,
      );
    } finally {
      setBusy(false);
    }
  }

  // --- Render --------------------------------------------------------------
  if (notFound) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <p className="text-slate-600">
          This lesson session couldn&apos;t be found.
        </p>
        <button
          onClick={() => router.push("/")}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Upload new material
        </button>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-slate-500">Loading lesson…</p>
      </main>
    );
  }

  const total = session.plan.steps.length;
  const step = session.plan.steps[currentStep];

  return (
    <main className="min-h-screen w-full bg-slate-100 lg:h-screen lg:overflow-hidden">
      {/* Three zones: BAR (sidebar) · DESK (whiteboard) · AI CHAT */}
      <div className="grid grid-cols-1 lg:h-full lg:grid-cols-[clamp(220px,18vw,280px)_minmax(0,1fr)_clamp(320px,28vw,440px)]">
        {/* ----- BAR ----- */}
        <LessonSidebar
          lessonTitle={session.plan.title}
          steps={session.plan.steps}
          currentStep={currentStep}
          busy={busy}
          muted={muted}
          onSelectStep={goToStep}
          onToggleMute={() => setMuted((m) => !m)}
          onExit={() => router.push("/")}
        />

        {/* ----- DESK ----- */}
        <section className="flex h-[78vh] min-h-0 flex-col bg-slate-100 lg:h-full">
          {/* Slim step header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white/70 px-5 py-3 backdrop-blur">
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900">
                {step?.title ?? session.plan.title}
              </h1>
              {step && (
                <p className="truncate text-xs text-slate-500">{step.goal}</p>
              )}
            </div>
            <span className="flex-none rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              Step {Math.min(currentStep + 1, total)} / {total}
            </span>
          </div>

          {/* The board itself */}
          <div className="min-h-0 flex-1 p-4">
            <Whiteboard commands={boardCommands} />
          </div>

          {/* Step navigation */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-white/70 px-4 py-3 backdrop-blur">
            <button
              onClick={() => goToStep(currentStep - 1)}
              disabled={busy || currentStep === 0}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ← Previous
            </button>
            <span className="hidden text-xs text-slate-400 sm:block">
              Progress is saved automatically
            </span>
            <button
              onClick={() => goToStep(currentStep + 1)}
              disabled={busy || currentStep >= total - 1}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next →
            </button>
          </div>
        </section>

        {/* ----- AI CHAT ----- */}
        <section className="flex h-[80vh] min-h-0 flex-col border-t border-slate-200 bg-white p-3 lg:h-full lg:border-l lg:border-t-0">
          <div className="mb-2 flex items-center gap-2 px-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <h2 className="text-sm font-semibold text-slate-700">AI Chat</h2>
          </div>
          <div className="min-h-0 flex-1">
            <ChatPanel messages={messages} onAsk={handleAsk} busy={busy} />
          </div>
        </section>
      </div>
    </main>
  );
}
