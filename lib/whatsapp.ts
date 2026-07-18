// WhatsApp Cloud API helpers.
//
// WHATSAPP_TOKEN is a temporary dev token that expires ~every 24h — if replies
// suddenly stop working, refresh it first before debugging anything else.

const GRAPH = "https://graph.facebook.com/v21.0";

function token(): string {
  const t = process.env.WHATSAPP_TOKEN;
  if (!t) throw new Error("WHATSAPP_TOKEN is not set.");
  return t;
}

function phoneNumberId(): string {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!id) throw new Error("WHATSAPP_PHONE_NUMBER_ID is not set.");
  return id;
}

/** Send a plain text reply to a WhatsApp user (message body ≤ 4096 chars). */
export async function sendWhatsAppText(to: string, body: string): Promise<void> {
  const res = await fetch(`${GRAPH}/${phoneNumberId()}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: body.slice(0, 4096) },
    }),
  });

  if (!res.ok) {
    throw new Error(
      `sendWhatsAppText failed: ${res.status} ${await res.text()}`,
    );
  }
}

/**
 * Download a WhatsApp media item by its media ID.
 *
 * WhatsApp gives you a media ID, not a file. Two-step fetch:
 *   1. GET the media ID -> returns JSON with a short-lived download URL.
 *   2. GET that URL WITH the same Bearer auth -> the actual bytes.
 * The second URL is on lookaside.fbsbx.com and still requires the token.
 */
export async function downloadWhatsAppMedia(mediaId: string): Promise<Buffer> {
  const metaRes = await fetch(`${GRAPH}/${mediaId}`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!metaRes.ok) {
    throw new Error(
      `media lookup failed: ${metaRes.status} ${await metaRes.text()}`,
    );
  }

  const { url } = (await metaRes.json()) as { url?: string };
  if (!url) throw new Error("media lookup returned no download URL.");

  const fileRes = await fetch(url, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!fileRes.ok) {
    throw new Error(
      `media download failed: ${fileRes.status} ${await fileRes.text()}`,
    );
  }

  return Buffer.from(await fileRes.arrayBuffer());
}

/**
 * Upload media (e.g. a generated voice note) to WhatsApp and return its media
 * ID. Sending our own media is also two-step: upload to get an ID, then send a
 * message that references that ID.
 */
export async function uploadWhatsAppMedia(
  bytes: Buffer,
  mimeType: string,
  filename: string,
): Promise<string> {
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", mimeType);
  form.append(
    "file",
    new Blob([new Uint8Array(bytes)], { type: mimeType }),
    filename,
  );

  const res = await fetch(`${GRAPH}/${phoneNumberId()}/media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`uploadWhatsAppMedia failed: ${res.status} ${await res.text()}`);
  }

  const { id } = (await res.json()) as { id?: string };
  if (!id) throw new Error("uploadWhatsAppMedia returned no media ID.");
  return id;
}

/** Send an audio message (voice note) by previously-uploaded media ID. */
export async function sendWhatsAppAudio(to: string, mediaId: string): Promise<void> {
  const res = await fetch(`${GRAPH}/${phoneNumberId()}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "audio",
      audio: { id: mediaId },
    }),
  });
  if (!res.ok) {
    throw new Error(`sendWhatsAppAudio failed: ${res.status} ${await res.text()}`);
  }
}
