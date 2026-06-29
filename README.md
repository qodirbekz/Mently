# Mently — Real-time AI Tutor (MVP)

Upload any PDF or text file and an AI tutor teaches it back to you live:
it explains each step (with a placeholder voice), writes matching notes and
formulas on a whiteboard as it talks, and answers your questions in real time.

Built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, and
the **Google Gemini API** (`gemini-2.5-flash`).

## Features (MVP scope)

- Upload material (PDF or `.txt`)
- Gemini analyzes it and generates a 3–5 step lesson plan (JSON via
  `responseSchema`)
- Lesson session screen: HTML canvas whiteboard on the left, chat stream on the
  right
- Each step returns an explanation **plus** structured `boardCommands` that are
  drawn on the whiteboard sequentially, with a small delay so it feels "live"
- Ask free-form questions any time; they're sent to Gemini with the lesson
  context
- Simple progress tracking via `localStorage` (which step you're on)
- Text-to-speech is a **clearly marked stub** (`lib/tts.ts`) — wire up
  ElevenLabs / OpenAI TTS later

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Add your Gemini API key (free at https://aistudio.google.com)
cp .env.local.example .env.local
# then edit .env.local and set GEMINI_API_KEY=...

# 3. Run the dev server
npm run dev
```

Open http://localhost:3000, upload a PDF or `.txt`, and the lesson begins.

## Project structure

```
app/
  page.tsx                  Home page (upload form)
  session/[id]/page.tsx     Lesson session (whiteboard + chat)
  api/analyze/route.ts      Material -> lesson plan
  api/lesson-step/route.ts  Step -> explanation + board commands
  api/ask/route.ts          Question -> answer
components/
  UploadForm.tsx
  Whiteboard.tsx            Canvas renderer for board commands
  ChatPanel.tsx
  ProgressBar.tsx
lib/
  gemini.ts                 All Gemini calls + responseSchema definitions
  pdfParser.ts              PDF text extraction (pdf-parse)
  tts.ts                    Text-to-speech STUB (replace later)
  types.ts                  Shared TypeScript interfaces
```

## Board command format

Gemini is constrained (via `responseMimeType: "application/json"` +
`responseSchema`) to return board commands shaped like:

```ts
type BoardCommand =
  | { action: "write_text"; content: string; position?: "top" | "middle" | "bottom" }
  | { action: "write_heading"; content: string }
  | { action: "draw_formula"; content: string }
  | { action: "draw_bullet_list"; items: string[] }
  | { action: "clear_board" };
```

## Not built yet (future versions)

Voice answers (speech-to-text), 3D avatar / lip-sync, adaptive difficulty,
analytics dashboard, auth/multi-user, and audio/video material uploads.
