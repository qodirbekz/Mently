import { NextResponse } from "next/server";
import { generateLessonStep } from "@/lib/gemini";
import type { LessonStep } from "@/lib/types";

export const runtime = "nodejs";

interface LessonStepBody {
  material?: string;
  lessonTitle?: string;
  step?: LessonStep;
  stepNumber?: number;
  totalSteps?: number;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LessonStepBody;
    const { material, lessonTitle, step, stepNumber, totalSteps } = body;

    if (!material || !step || !lessonTitle || !stepNumber || !totalSteps) {
      return NextResponse.json(
        { error: "Missing required fields." },
        { status: 400 },
      );
    }

    const result = await generateLessonStep({
      material,
      lessonTitle,
      step,
      stepNumber,
      totalSteps,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("/api/lesson-step failed:", err);
    const message =
      err instanceof Error ? err.message : "Failed to generate lesson step.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
