import OpenAI, { toFile } from "openai";

// gpt-5.6 has no audio input/output, so voice is handled by separate models:
// whisper-1 for speech-to-text and tts-1 for text-to-speech. These being
// separate calls is expected, not a workaround to be "fixed" later.
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Transcribe a farmer's voice note to text with whisper-1.
 * @param buffer raw audio bytes (WhatsApp voice notes are OGG/Opus).
 */
export async function transcribeAudio(buffer: Buffer): Promise<string> {
  const file = await toFile(buffer, "voice-note.ogg", { type: "audio/ogg" });
  const result = await openai.audio.transcriptions.create({
    file,
    model: "whisper-1",
  });
  return result.text;
}

/**
 * Turn the diagnosis text into a spoken voice note with tts-1.
 * Returns OGG/Opus bytes so WhatsApp renders it as a playable voice note.
 */
export async function generateSpeech(text: string): Promise<Buffer> {
  const response = await openai.audio.speech.create({
    model: "tts-1",
    voice: "alloy",
    input: text,
    response_format: "opus",
  });
  return Buffer.from(await response.arrayBuffer());
}
