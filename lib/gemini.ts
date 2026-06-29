// All Google Gemini API calls live here.
//
// We use the @google/generative-ai SDK with structured-output mode:
// `responseMimeType: "application/json"` + `responseSchema` so the model is
// *forced* to return JSON matching our shape, rather than us hoping the prompt
// produces valid JSON.

import {
  GoogleGenerativeAI,
  SchemaType,
  type Schema,
} from "@google/generative-ai";
import type {
  BoardCommand,
  LessonPlan,
  LessonStep,
  LessonStepResponse,
  RawBoardCommand,
} from "./types";

const MODEL_NAME = "gemini-2.5-flash";

// Keep prompts well within free-tier token limits by capping how much raw
// material we send to the model.
const MAX_MATERIAL_CHARS = 30_000;
const MAX_CONTEXT_CHARS = 12_000;

function getClient(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Copy .env.local.example to .env.local and add your key.",
    );
  }
  return new GoogleGenerativeAI(apiKey);
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) : text;
}

// A shared persona so every call teaches like a real, thorough human tutor
// instead of giving terse "answers".
const TUTOR_SYSTEM = [
  "You are Mently, an expert, warm and patient human tutor.",
  "You do not just give answers — you TEACH: you build intuition first, use",
  "plain language, concrete examples and analogies, and you scaffold from",
  "simple to complex. You speak aloud to one student in a friendly tone.",
  "Be thorough and engaging, never shallow. Always check understanding at the",
  "end with a single focused question.",
  "",
  "FORMULA RULE: whenever you output a formula via draw_formula, it MUST be",
  "valid LaTeX with NO delimiters (no $, no \\( \\), no \\[ \\]).",
  "Examples: 'f(x) = x^3 - 2x^2 - x + 2', '\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}'.",
  "For chemistry use \\mathrm with _ and ^, e.g.",
  "'\\mathrm{CH_3Br} \\rightarrow \\mathrm{CH_3^+} + \\mathrm{Br^-}'.",
  "Never put prose sentences inside draw_formula.",
].join("\n");

// Shared decoding settings tuned for richer, more "teacherly" output.
// gemini-2.5-flash spends part of the token budget on internal "thinking",
// so we give it plenty of room — otherwise the JSON reply gets truncated.
const RICH_GENERATION = {
  temperature: 0.8,
  maxOutputTokens: 8192,
};

/** Parse model JSON defensively: strip accidental code fences and whitespace. */
function parseJson<T>(text: string): T {
  let t = text.trim();
  if (t.startsWith("```")) {
    t = t
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```$/, "")
      .trim();
  }
  return JSON.parse(t) as T;
}

// --- Response schemas -------------------------------------------------------

const lessonPlanSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    title: { type: SchemaType.STRING },
    steps: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING },
          goal: { type: SchemaType.STRING },
        },
        required: ["title", "goal"],
      },
    },
  },
  required: ["title", "steps"],
};

const lessonStepSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    explanation: { type: SchemaType.STRING },
    boardCommands: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          action: {
            type: SchemaType.STRING,
            enum: [
              "write_text",
              "write_heading",
              "draw_formula",
              "draw_bullet_list",
              "clear_board",
            ],
            format: "enum",
          },
          content: { type: SchemaType.STRING },
          items: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
          },
          position: {
            type: SchemaType.STRING,
            enum: ["top", "middle", "bottom"],
            format: "enum",
          },
        },
        required: ["action"],
      },
    },
  },
  required: ["explanation", "boardCommands"],
};

// --- Normalization ----------------------------------------------------------

/**
 * Convert the loose `RawBoardCommand` shape Gemini returns into our strict
 * `BoardCommand` discriminated union, dropping anything malformed.
 */
function normalizeBoardCommands(raw: RawBoardCommand[]): BoardCommand[] {
  const commands: BoardCommand[] = [];
  for (const cmd of raw ?? []) {
    switch (cmd.action) {
      case "write_text":
        if (cmd.content) {
          commands.push({
            action: "write_text",
            content: cmd.content,
            position: cmd.position,
          });
        }
        break;
      case "write_heading":
        if (cmd.content) {
          commands.push({ action: "write_heading", content: cmd.content });
        }
        break;
      case "draw_formula":
        if (cmd.content) {
          commands.push({ action: "draw_formula", content: cmd.content });
        }
        break;
      case "draw_bullet_list":
        if (cmd.items && cmd.items.length > 0) {
          commands.push({ action: "draw_bullet_list", items: cmd.items });
        }
        break;
      case "clear_board":
        commands.push({ action: "clear_board" });
        break;
      default:
        // Unknown action — ignore.
        break;
    }
  }
  return commands;
}

// --- Public API -------------------------------------------------------------

/** Analyze raw material text and produce a 3-5 step lesson plan. */
export async function generateLessonPlan(material: string): Promise<LessonPlan> {
  const model = getClient().getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: TUTOR_SYSTEM,
  });

  const prompt = [
    "Read the study material below and design a lesson plan with 3 to 5 steps",
    "that builds understanding progressively (simple foundations first, then",
    "deeper ideas). Each step needs a short, specific title and a one-sentence",
    "learning goal. Also give the overall lesson a short, clear title.",
    "",
    "STUDY MATERIAL:",
    truncate(material, MAX_MATERIAL_CHARS),
  ].join("\n");

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      ...RICH_GENERATION,
      responseMimeType: "application/json",
      responseSchema: lessonPlanSchema,
    },
  });

  const plan = parseJson<LessonPlan>(result.response.text());

  // Defensive clamp: keep the plan within the promised 3-5 step range.
  if (!Array.isArray(plan.steps)) {
    plan.steps = [];
  }
  plan.steps = plan.steps.slice(0, 5);

  return plan;
}

interface LessonStepParams {
  material: string;
  lessonTitle: string;
  step: LessonStep;
  stepNumber: number; // 1-based
  totalSteps: number;
}

/** Produce a spoken-style explanation plus whiteboard commands for one step. */
export async function generateLessonStep(
  params: LessonStepParams,
): Promise<LessonStepResponse> {
  const { material, lessonTitle, step, stepNumber, totalSteps } = params;
  const model = getClient().getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: TUTOR_SYSTEM,
  });

  const prompt = [
    `You are teaching the lesson "${lessonTitle}".`,
    `This is step ${stepNumber} of ${totalSteps}: "${step.title}".`,
    `Goal of this step: ${step.goal}.`,
    "",
    "Teach THIS step properly, like a real classroom tutor. Return:",
    "",
    "1. `explanation` — a rich, spoken explanation (aim for 5-8 short",
    "   paragraphs). Structure it like real teaching:",
    "   - open with WHY this matters / a hook",
    "   - explain the core idea in plain language, step by step",
    "   - give at least one concrete worked example or analogy",
    "   - point out a common mistake or misconception to avoid",
    "   - finish with ONE check-for-understanding question.",
    "   Write warmly, as if speaking aloud. Do NOT be terse.",
    "",
    "2. `boardCommands` — 4 to 8 ordered items to write on the whiteboard as",
    "   you talk. Use write_heading for the step title, write_text for short",
    "   key points (a few words each, not full paragraphs), draw_formula for",
    "   any math/chemistry (valid LaTeX, no delimiters — see the formula rule),",
    "   and draw_bullet_list for short lists. The board should summarize the",
    "   key takeaways, not repeat the whole explanation.",
    "",
    "Base everything strictly on this material:",
    truncate(material, MAX_CONTEXT_CHARS),
  ].join("\n");

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      ...RICH_GENERATION,
      responseMimeType: "application/json",
      responseSchema: lessonStepSchema,
    },
  });

  const parsed = parseJson<{
    explanation: string;
    boardCommands: RawBoardCommand[];
  }>(result.response.text());

  return {
    explanation: parsed.explanation ?? "",
    boardCommands: normalizeBoardCommands(parsed.boardCommands),
  };
}

interface AskParams {
  question: string;
  material: string;
  lessonTitle: string;
  currentStepTitle: string;
}

/** Answer a free-form student question using the lesson context. */
export async function answerQuestion(params: AskParams): Promise<string> {
  const { question, material, lessonTitle, currentStepTitle } = params;
  const model = getClient().getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: TUTOR_SYSTEM,
  });

  const prompt = [
    `You are teaching "${lessonTitle}". The student is on step:`,
    `"${currentStepTitle}".`,
    "Answer their question like a tutor: clear and well-explained, with an",
    "example if it helps understanding. Keep it focused (don't over-explain),",
    "and ground it in the material below. If the answer isn't in the material,",
    "say so briefly and give your best general explanation.",
    "",
    "MATERIAL:",
    truncate(material, MAX_CONTEXT_CHARS),
    "",
    `STUDENT QUESTION: ${question}`,
  ].join("\n");

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: RICH_GENERATION,
  });
  return result.response.text();
}
