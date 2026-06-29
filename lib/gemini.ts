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
  const model = getClient().getGenerativeModel({ model: MODEL_NAME });

  const prompt = [
    "You are an expert tutor. Read the following study material and design a",
    "concise lesson plan with between 3 and 5 steps that builds understanding",
    "progressively. Each step needs a short title and a one-sentence learning",
    "goal. Also give the overall lesson a short title.",
    "",
    "STUDY MATERIAL:",
    truncate(material, MAX_MATERIAL_CHARS),
  ].join("\n");

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: lessonPlanSchema,
    },
  });

  const plan = JSON.parse(result.response.text()) as LessonPlan;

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
  const model = getClient().getGenerativeModel({ model: MODEL_NAME });

  const prompt = [
    `You are a live tutor teaching the lesson "${lessonTitle}".`,
    `This is step ${stepNumber} of ${totalSteps}: "${step.title}".`,
    `The goal of this step is: ${step.goal}.`,
    "",
    "Teach THIS step only. Provide:",
    "1. `explanation`: a clear, friendly spoken explanation (a few short",
    "   paragraphs) as if talking aloud to the student. End by checking their",
    "   understanding with one short question.",
    "2. `boardCommands`: an ordered list of things to write on a whiteboard",
    "   while you speak. Use write_heading for the step title, write_text for",
    "   key points, draw_formula for any formulas (LaTeX or plain text), and",
    "   draw_bullet_list for lists. Keep each text item short (it must fit on a",
    "   whiteboard). Use 3-7 board commands total.",
    "",
    "Base everything strictly on this material:",
    truncate(material, MAX_CONTEXT_CHARS),
  ].join("\n");

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: lessonStepSchema,
    },
  });

  const parsed = JSON.parse(result.response.text()) as {
    explanation: string;
    boardCommands: RawBoardCommand[];
  };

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
  const model = getClient().getGenerativeModel({ model: MODEL_NAME });

  const prompt = [
    `You are a live tutor teaching "${lessonTitle}".`,
    `The student is currently on the step: "${currentStepTitle}".`,
    "Answer their question clearly and concisely, grounded in the material",
    "below. If the answer isn't in the material, say so briefly and give your",
    "best general explanation.",
    "",
    "MATERIAL:",
    truncate(material, MAX_CONTEXT_CHARS),
    "",
    `STUDENT QUESTION: ${question}`,
  ].join("\n");

  const result = await model.generateContent(prompt);
  return result.response.text();
}
