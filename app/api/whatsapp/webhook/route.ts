import { diagnoseAndBuildReportUrl } from "@/lib/diagnosis";
import { outbreakAlert } from "@/lib/outbreak";
import { generateSpeech, transcribeAudio } from "@/lib/voice";
import {
  downloadWhatsAppMedia,
  sendWhatsAppAudio,
  sendWhatsAppText,
  uploadWhatsAppMedia,
} from "@/lib/whatsapp";
import type { Diagnosis } from "@/types/diagnosis";

// NOTE: Local testing needs a public HTTPS URL — Meta will not deliver to
// localhost. Run `ngrok http 3000` and register the ngrok HTTPS URL (with
// /api/whatsapp/webhook) plus WHATSAPP_VERIFY_TOKEN in the Meta app dashboard.

/**
 * GET — Meta's webhook verification handshake. Meta calls this once when you
 * register the webhook, echoing hub.challenge if hub.verify_token matches ours.
 */
export function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const verifyToken = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    verifyToken === process.env.WHATSAPP_VERIFY_TOKEN &&
    challenge
  ) {
    return new Response(challenge, { status: 200 });
  }

  return new Response("Forbidden", { status: 403 });
}

/**
 * POST — incoming events. This endpoint also receives delivery/read receipts
 * and status updates with no `messages` array, so we ignore anything that
 * isn't an actual inbound message. Always return 200 quickly so Meta doesn't
 * retry; do the slow work (download + OpenAI) before replying.
 */
export async function POST(request: Request) {
  let body: WhatsAppWebhookBody;
  try {
    body = (await request.json()) as WhatsAppWebhookBody;
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  const message = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  // No message => delivery/read receipt or status update. Acknowledge and stop.
  if (!message) {
    return new Response("OK", { status: 200 });
  }

  const from = message.from;

  try {
    if (message.type === "image" && message.image?.id) {
      // Stateless: diagnose the photo immediately. A caption, if present, is
      // used as the farmer's question. (Spoken questions come as a separate
      // WhatsApp message, which we intentionally don't pair — see below.)
      const bytes = await downloadWhatsAppMedia(message.image.id);
      const question = message.image.caption?.trim() ?? "";
      await handleCropImage(from, bytes.toString("base64"), question);
    } else if (message.type === "audio" && message.audio?.id) {
      // A voice note arrives as its own message with no image attached, and we
      // keep no state to pair it with a photo. So transcribe it, echo it back
      // (voice-in confirmed), and ask the farmer to resend as a photo caption.
      const bytes = await downloadWhatsAppMedia(message.audio.id);
      const question = await transcribeAudio(bytes);
      await sendWhatsAppText(
        from,
        `🎤 I heard: "${question}"\n\nTo diagnose it, send me a photo of the crop with your question typed as the caption.`,
      );
    } else {
      await sendWhatsAppText(
        from,
        "👋 Send me a photo of your crop and I'll tell you what's wrong and how to treat it. You can type a question as the photo's caption too.",
      );
    }
  } catch (err) {
    console.error("webhook handler error:", err);
    // Never crash — reply gracefully so the farmer isn't left hanging.
    try {
      await sendWhatsAppText(
        from,
        "Sorry, something went wrong on my side. Please try sending the photo again in a moment.",
      );
    } catch (replyErr) {
      console.error("failed to send error reply:", replyErr);
    }
  }

  return new Response("OK", { status: 200 });
}

async function handleCropImage(
  from: string,
  imageBase64: string,
  question: string,
): Promise<void> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { diagnosis, reportUrl } = await diagnoseAndBuildReportUrl(
    imageBase64,
    question,
    baseUrl,
  );

  const alert = outbreakAlert(diagnosis) ?? "";
  const reply =
    `🌱 *${diagnosis.disease}* on your ${diagnosis.crop.toLowerCase()}\n` +
    `Severity: ${diagnosis.severity.toUpperCase()} · ${Math.round(diagnosis.confidence * 100)}% confidence\n\n` +
    `${diagnosis.cause}\n\n` +
    `See your full treatment plan:\n${reportUrl}` +
    alert;

  await sendWhatsAppText(from, reply);

  // Voice-out: speak the diagnosis back as a WhatsApp voice note. Best-effort —
  // if TTS or the media upload fails, the farmer still has the text + report,
  // so we log and move on rather than failing the whole reply.
  try {
    const audio = await generateSpeech(spokenSummary(diagnosis));
    const mediaId = await uploadWhatsAppMedia(audio, "audio/ogg", "diagnosis.ogg");
    await sendWhatsAppAudio(from, mediaId);
  } catch (voiceErr) {
    console.error("voice reply failed (text reply already sent):", voiceErr);
  }
}

// A concise, natural-sounding script for the spoken reply (not the full plan).
function spokenSummary(d: Diagnosis): string {
  const today = d.today[0] ? ` Today, ${d.today[0].toLowerCase()}` : "";
  return (
    `Your ${d.crop.toLowerCase()} plant likely has ${d.disease}. ` +
    `The severity looks ${d.severity}. ${d.cause}${today} ` +
    `Open the link I sent for the full treatment plan.`
  );
}

// Minimal shape of the WhatsApp Cloud API webhook payload we care about.
interface WhatsAppWebhookBody {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: WhatsAppMessage[];
      };
    }>;
  }>;
}

interface WhatsAppMessage {
  from: string;
  type: string;
  image?: { id: string; caption?: string };
  audio?: { id: string };
}
