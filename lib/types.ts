// Shared TypeScript interfaces for the AI tutor app.

/** A single step in a generated lesson plan. */
export interface LessonStep {
  title: string;
  goal: string;
}

/** The full lesson plan returned by /api/analyze. */
export interface LessonPlan {
  title: string;
  steps: LessonStep[];
}

/**
 * A command describing something to render on the whiteboard.
 * This is a discriminated union on `action`.
 */
export type BoardCommand =
  | { action: "write_text"; content: string; position?: "top" | "middle" | "bottom" }
  | { action: "write_heading"; content: string }
  | { action: "draw_formula"; content: string } // LaTeX or plain-text formula
  | { action: "draw_bullet_list"; items: string[] }
  | { action: "clear_board" };

/**
 * Raw shape Gemini returns for board commands. Because Gemini's responseSchema
 * cannot express a true discriminated union, every field other than `action`
 * is optional and we normalize into `BoardCommand` on the client/server.
 */
export interface RawBoardCommand {
  action: BoardCommand["action"];
  content?: string;
  items?: string[];
  position?: "top" | "middle" | "bottom";
}

/** Response from /api/lesson-step. */
export interface LessonStepResponse {
  explanation: string;
  boardCommands: BoardCommand[];
}

/** A message in the chat stream. */
export interface ChatMessage {
  id: string;
  role: "tutor" | "user";
  content: string;
}

/** Everything we persist in localStorage for a given session id. */
export interface StoredSession {
  plan: LessonPlan;
  material: string;
}
