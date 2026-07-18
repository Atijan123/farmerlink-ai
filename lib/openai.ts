import OpenAI from "openai";
import { DIAGNOSIS_PROMPT } from "@/lib/prompts";
import type { Diagnosis } from "@/types/diagnosis";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// IMPORTANT: always spell out "gpt-5.6-terra". The bare "gpt-5.6" alias
// silently routes to the ~2x-priced Sol tier and burns Terra credits fast.
const DIAGNOSIS_MODEL = "gpt-5.6-terra";

/**
 * Send a crop photo (+ optional farmer question) to the vision model and get a
 * structured Diagnosis back.
 *
 * @param imageBase64 raw base64 of the image bytes (no data: prefix).
 * @param question    the farmer's transcribed question, or "" if none.
 *
 * The image is passed inline as a base64 data URL — WhatsApp media URLs can't
 * be fetched by OpenAI (they need Meta auth), so we never hand over a URL.
 */
export async function analyzeCropImage(
  imageBase64: string,
  question: string,
): Promise<Diagnosis> {
  const userText =
    question.trim().length > 0
      ? `The farmer asks: "${question.trim()}". Diagnose the crop in this photo.`
      : "Diagnose the crop in this photo.";

  const completion = await openai.chat.completions.create({
    model: DIAGNOSIS_MODEL,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: DIAGNOSIS_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: userText },
          {
            type: "image_url",
            image_url: { url: `data:image/jpeg;base64,${imageBase64}` },
          },
        ],
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("OpenAI returned an empty diagnosis response.");
  }

  return normalizeDiagnosis(JSON.parse(raw));
}

// Guarantee the shape the report card renders, even if the model omits a field
// or returns an odd type — so a malformed response degrades instead of crashing.
function normalizeDiagnosis(raw: unknown): Diagnosis {
  const d = (raw ?? {}) as Record<string, unknown>;

  const str = (v: unknown, fallback = ""): string =>
    typeof v === "string" && v.trim() ? v : fallback;
  const list = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

  const severity = d.severity;
  const confidence = Number(d.confidence);

  return {
    crop: str(d.crop, "Your crop"),
    disease: str(d.disease, "Unclear — please consult a local extension officer"),
    confidence:
      Number.isFinite(confidence) && confidence >= 0 && confidence <= 1
        ? confidence
        : 0.5,
    severity:
      severity === "low" || severity === "medium" || severity === "high"
        ? severity
        : "medium",
    cause: str(d.cause, "We could not fully identify the problem from this photo."),
    today: list(d.today),
    thisWeek: list(d.thisWeek),
    prevention: list(d.prevention),
    region: str(d.region, "The Gambia"),
  };
}
