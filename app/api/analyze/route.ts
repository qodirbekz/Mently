import { NextResponse } from "next/server";
import { generateLessonPlan } from "@/lib/gemini";
import { extractPdfText } from "@/lib/pdfParser";

// pdf-parse needs the Node.js runtime (uses Buffer / fs), not the Edge runtime.
export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB upload cap

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided." },
        { status: 400 },
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File is too large (max 10 MB)." },
        { status: 413 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    // Extract plain text from the upload.
    const material = isPdf
      ? await extractPdfText(buffer)
      : buffer.toString("utf-8").trim();

    if (!material) {
      return NextResponse.json(
        { error: "Could not read any text from that file." },
        { status: 422 },
      );
    }

    const plan = await generateLessonPlan(material);

    return NextResponse.json({ plan, material });
  } catch (err) {
    console.error("/api/analyze failed:", err);
    const message =
      err instanceof Error ? err.message : "Failed to analyze material.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
