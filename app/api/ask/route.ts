import { NextResponse } from "next/server";
import { answerQuestion } from "@/lib/gemini";

export const runtime = "nodejs";

interface AskBody {
  question?: string;
  material?: string;
  lessonTitle?: string;
  currentStepTitle?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AskBody;
    const { question, material, lessonTitle, currentStepTitle } = body;

    if (!question || !material || !lessonTitle) {
      return NextResponse.json(
        { error: "Missing required fields." },
        { status: 400 },
      );
    }

    const answer = await answerQuestion({
      question,
      material,
      lessonTitle,
      currentStepTitle: currentStepTitle ?? "",
    });

    return NextResponse.json({ answer });
  } catch (err) {
    console.error("/api/ask failed:", err);
    const message =
      err instanceof Error ? err.message : "Failed to answer question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
