# FarmerLink AI

## What this is

An OpenAI hackathon submission. Judging criteria: strong use of GPT-5.6/Codex,
a complete product experience, a real problem with a believable solution, a
creative angle beyond a basic chatbot.

FarmerLink AI is an AI agricultural extension worker for smallholder farmers
in West Africa (Gambia-focused), delivered entirely over WhatsApp — no app to
download. A farmer sends a photo of a diseased crop plus a voice note
question. The bot replies with a diagnosis, severity, and treatment plan,
spoken back as a voice note, plus a link to a visual "report card" web page.
A seeded demo feature shows a community outbreak alert when multiple nearby
reports match the same issue.

**Why WhatsApp, not a native app:** zero install/onboarding friction, and it's
economically right — when a farmer messages first, WhatsApp opens a free
24-hour service window where replies (including images and voice) cost
nothing.

**Why this isn't just another crop-disease-detector:** Plantix already does
AI crop diagnosis at huge scale — we are not competing on diagnosis breadth.
Differentiation is voice-first interaction, zero-download, and local West
African language support (Wolof/Mandinka), none of which Plantix offers well.
Keep this framing in mind for any product decision — the "why not Plantix"
answer needs to stay coherent.

## Current state — verify before trusting this

Days 1–2 of a 6-day plan were built in a previous session using a different
tool (not Claude Code). Believed state:

- Day 1: Next.js 15 scaffold (App Router, TypeScript, Tailwind CSS),
  `components/ReportCard.tsx`, `SeverityBadge.tsx`, `ActionPlan.tsx`,
  `app/report/[id]/page.tsx` rendering a hardcoded mock `Diagnosis`.
- Day 2: `lib/report-link.ts` with `encodeDiagnosis`/`decodeDiagnosis`
  (JSON → base64url, and back), the report page updated to decode from
  `params.id` with a fallback to the mock diagnosis, and a debug endpoint
  at `app/api/report/[id]/route.ts`.

**Before writing any new code: read the actual repo (`app/`, `components/`,
`lib/`, `types/`) and confirm what's really there. Treat the above as the
intended plan, not verified fact.** If something differs from this
description, go with what's actually in the repo and flag the discrepancy
rather than silently overwriting it.

## Remaining work — build in this order, one day at a time

**Day 3 — real OpenAI diagnosis**
- `lib/prompts.ts`: a `DIAGNOSIS_PROMPT` system prompt — agricultural
  extension worker for West African smallholder farmers, must respond with
  strict JSON only matching the `Diagnosis` shape, no brand-name pesticides.
- `lib/openai.ts`: `analyzeCropImage(imageBase64, question)` using the
  OpenAI Node SDK, model `gpt-5.6-terra`, `response_format: json_object`,
  image passed as a `image_url` content block pointing at a base64 data URL
  (not a hosted URL).
- `lib/diagnosis.ts`: `diagnoseAndBuildReportUrl(imageBase64, question,
  baseUrl)` — calls `analyzeCropImage`, builds the full report URL with
  `encodeDiagnosis`, returns both.
- Test against a real image from `/demo-assets` before moving on. Don't
  iterate on prompt wording dozens of times — credits need to last through
  the actual demo.

**Day 4 — WhatsApp webhook, end to end**
- `lib/whatsapp.ts`: `sendWhatsAppText(to, body)` and
  `downloadWhatsAppMedia(mediaId)`. WhatsApp media arrives as a media ID,
  not a file — two-step fetch: GET the ID for a temporary URL, then GET
  that URL with the same auth header for the actual bytes.
- `app/api/whatsapp/webhook/route.ts`: GET handler answers Meta's
  verification challenge (check `hub.verify_token` against
  `WHATSAPP_VERIFY_TOKEN`, echo `hub.challenge`). POST handler receives
  messages — pull `entry[0].changes[0].value.messages[0]`, ignore if absent
  (delivery/read receipts also hit this endpoint). On an image message:
  download it, base64-encode it, run it through Day 3's diagnosis flow,
  reply with disease + severity + report link.
- Explain (in comments or to the user) that local testing needs ngrok since
  Meta requires a public HTTPS URL.

**Day 5 — voice in and out**
- `lib/voice.ts`: `transcribeAudio(buffer)` using `whisper-1`,
  `generateSpeech(text)` using `tts-1`. `gpt-5.6` has no audio
  input/output — these stay separate calls, that's expected, not a
  workaround to fix later.
- Handle `message.type === "audio"` in the webhook: download, transcribe,
  feed the transcribed text into the existing diagnosis flow as the
  question. Reply with a generated voice note alongside the text + link.

**Day 6 — seeded outbreak alert + polish**
- A small hardcoded array of fake recent reports (crop, issue, region,
  count) — no database. If a new diagnosis matches an existing
  issue+region with count ≥ 2, append an alert line to the reply framed as
  "consider sharing this in your community WhatsApp group." Comment clearly
  that this is a seeded demo of the concept, not live cross-farmer
  aggregation — don't overclaim in the code or the pitch.
- Error handling pass: OpenAI call fails, WhatsApp media download fails,
  unhandled message types — reply gracefully, don't crash.
- Final visual polish pass on the report card — it's the one place with
  real design control, since the rest lives inside a WhatsApp thread.

## Locked-in technical decisions — don't deviate without flagging it first

- **Model:** `gpt-5.6-terra` for diagnosis — this is the tier our hackathon
  credits actually cover. Never use the bare `"gpt-5.6"` string; that alias
  silently routes to Sol (roughly 2x the price of Terra) with no error, and
  will burn through Terra-scoped credits fast. Always spell out
  `gpt-5.6-terra` explicitly. This is also judged partly on strong use of
  GPT-5.6 — don't quietly swap to a different model family regardless.
- **No database.** Diagnosis data is base64url-encoded directly into the
  report URL, not stored in an in-memory object. Vercel serverless
  functions aren't guaranteed to share memory between the webhook
  invocation and the report page invocation — an in-memory store can work
  locally and then intermittently fail once deployed.
- **WhatsApp media** requires the two-step download described above before
  it can be sent to OpenAI — never pass a raw WhatsApp media URL to
  OpenAI's vision API directly, it can't authenticate against Meta's URL.

## Environment variables

`OPENAI_API_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
`WHATSAPP_VERIFY_TOKEN`, `NEXT_PUBLIC_APP_URL`

`WHATSAPP_TOKEN` is a temporary token that expires every 24 hours during
development — if WhatsApp replies suddenly stop working, this is almost
always why.