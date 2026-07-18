// Day 3 smoke test — run the real diagnosis flow against a local image.
//
// Usage:
//   1. Put a crop photo in ./demo-assets (e.g. demo-assets/tomato.jpg)
//   2. Ensure OPENAI_API_KEY is set in .env.local
//   3. node scripts/test-diagnosis.mjs demo-assets/tomato.jpg "what is wrong with my plant?"
//
// This calls OpenAI for real, so it spends credits. Run it a few times, not
// dozens — Terra credits need to last through the actual demo.

import fs from "node:fs";
import path from "node:path";
import OpenAI from "openai";

// Minimal .env.local loader (avoids adding a dependency).
const envPath = path.resolve(".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const [imagePath, question = ""] = process.argv.slice(2);
if (!imagePath) {
  console.error("Usage: node scripts/test-diagnosis.mjs <image-path> [question]");
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY is not set (add it to .env.local).");
  process.exit(1);
}

const imageBase64 = fs.readFileSync(path.resolve(imagePath)).toString("base64");
const ext = path.extname(imagePath).slice(1) || "jpeg";

const DIAGNOSIS_PROMPT = fs
  .readFileSync(path.resolve("lib/prompts.ts"), "utf8")
  .match(/export const DIAGNOSIS_PROMPT = `([\s\S]*?)`;/)[1];

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const userText =
  question.trim().length > 0
    ? `The farmer asks: "${question.trim()}". Diagnose the crop in this photo.`
    : "Diagnose the crop in this photo.";

console.log(`\nDiagnosing ${imagePath}${question ? ` — "${question}"` : ""}...\n`);

const completion = await openai.chat.completions.create({
  model: "gpt-5.6-terra",
  response_format: { type: "json_object" },
  messages: [
    { role: "system", content: DIAGNOSIS_PROMPT },
    {
      role: "user",
      content: [
        { type: "text", text: userText },
        { type: "image_url", image_url: { url: `data:image/${ext};base64,${imageBase64}` } },
      ],
    },
  ],
});

const raw = completion.choices[0]?.message?.content ?? "";
const diagnosis = JSON.parse(raw);
console.log(JSON.stringify(diagnosis, null, 2));

const encoded = Buffer.from(JSON.stringify(diagnosis), "utf8").toString("base64url");
console.log(`\nReport URL: http://localhost:3000/report/${encoded}\n`);
