// ============================================================================
// TEXT-TO-SPEECH STUB / MOCK
// ============================================================================
// This is intentionally a placeholder. The real integration (ElevenLabs or
// OpenAI TTS) will be wired up later with an API key.
//
// TODO(tts): Replace the body of `speak()` with a real call, e.g.:
//   - POST the text to ElevenLabs / OpenAI TTS
//   - receive audio bytes
//   - play them via an <audio> element or Web Audio API
//
// For now this just logs, and (best-effort) uses the browser's built-in
// SpeechSynthesis so there's *some* audible feedback during development.
// None of this counts as the real integration — it's a mock.
// ============================================================================

export function speak(text: string): void {
  // eslint-disable-next-line no-console
  console.log("[TTS STUB] would speak:", text);

  // Best-effort placeholder using the free browser Web Speech API.
  // Remove/replace this when wiring up the real TTS provider.
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore — this is only a placeholder.
    }
  }
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
