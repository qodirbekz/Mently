"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LessonPlan } from "@/lib/types";

const ACCEPTED = ".pdf,.txt,text/plain,application/pdf";

export default function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!file) {
      setError("Please choose a PDF or .txt file first.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(body?.error ?? `Analysis failed (${res.status}).`);
      }

      const { plan, material } = (await res.json()) as {
        plan: LessonPlan;
        material: string;
      };

      // Persist the session to localStorage (no DB yet for the MVP) and
      // navigate to the lesson screen.
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : String(Date.now());

      localStorage.setItem(
        `tutor-session-${id}`,
        JSON.stringify({ plan, material }),
      );
      localStorage.setItem(`tutor-progress-${id}`, "0");

      router.push(`/session/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <label
        htmlFor="material"
        className="block text-sm font-medium text-slate-700"
      >
        Upload material to learn (PDF or .txt)
      </label>

      <input
        id="material"
        name="material"
        type="file"
        accept={ACCEPTED}
        disabled={loading}
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="mt-2 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-indigo-500 disabled:opacity-50"
      />

      {file && (
        <p className="mt-2 truncate text-xs text-slate-500">
          Selected: {file.name}
        </p>
      )}

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-5 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Analyzing material…" : "Start lesson"}
      </button>
    </form>
  );
}
