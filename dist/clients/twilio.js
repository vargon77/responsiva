import twilio from "twilio";
import { config } from "../config.js";
const client = twilio(config.TWILIO_ACCOUNT_SID, config.TWILIO_AUTH_TOKEN);
function toWhatsApp(phone) {
    return phone.startsWith("whatsapp:") ? phone : `whatsapp:+${phone.replace(/\D/g, "")}`;
}
export async function sendText(to, body) {
    await client.messages.create({
        from: config.TWILIO_WHATSAPP_FROM,
        to: toWhatsApp(to),
        body
    });
}
export async function sendMedia(to, body, mediaUrl) {
    await client.messages.create({
        from: config.TWILIO_WHATSAPP_FROM,
        to: toWhatsApp(to),
        body,
        mediaUrl: [mediaUrl]
    });
}
export async function downloadMedia(url) {
    const auth = Buffer.from(`${config.TWILIO_ACCOUNT_SID}:${config.TWILIO_AUTH_TOKEN}`).toString("base64");
    const res = await fetch(url, {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(30_000)
    });
    if (!res.ok)
        throw new Error(`Twilio media HTTP ${res.status}`);
    const mime = res.headers.get("content-type")?.split(";")[0] ?? "application/octet-stream";
    const array = await res.arrayBuffer();
    const buffer = Buffer.from(array);
    if (buffer.length > 15 * 1024 * 1024) {
        throw new Error("Archivo mayor a 15 MB");
    }
    const ext = mime === "image/jpeg"
        ? "jpg"
        : mime === "image/png"
            ? "png"
            : mime === "application/pdf"
                ? "pdf"
                : "bin";
    return { buffer, mime, filename: `media_${Date.now()}.${ext}` };
}
