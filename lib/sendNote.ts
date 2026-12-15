import { topicLabel, validate, type FieldErrors } from "./contact";
import { recaptchaToken } from "./recaptcha";
/**
 * Deliver a note straight from the browser to Web3Forms. The site is a static export for
 * GitHub Pages, so there is no server of our own; spam checks happen here and at Web3Forms.
 *
 *   NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY  form key from app.web3forms.com (public by design)
 *   NEXT_PUBLIC_RECAPTCHA_SITE_KEY    optional reCAPTCHA v3 site key; the secret goes in the
 *                                     Web3Forms dashboard, which verifies the token (Pro plan)
 */
const ACCESS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY || "";
const dev = process.env.NODE_ENV !== "production";
const MIN_FILL_MS = 3000; // a person can't write a note faster than this
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const SENT_KEY = "sb-contact-sent";

export type SendResult = { ok: true } | { ok: false; error: string; fields?: FieldErrors };

// Courtesy limit per browser. Real abuse limits are enforced by Web3Forms.
function recentSends(now: number): number[] {
  try { return (JSON.parse(localStorage.getItem(SENT_KEY) || "[]") as number[]).filter((t) => now - t < WINDOW_MS); } catch { return []; }
}
function rememberSend(now: number) {
  try { localStorage.setItem(SENT_KEY, JSON.stringify([...recentSends(now), now])); } catch {}
}

export async function sendNote(input: Record<string, unknown> & { botcheck: boolean; startedAt: number }, signal: AbortSignal): Promise<SendResult> {
  const now = Date.now();
  // Bots: a filled honeypot or an impossibly fast submission gets a quiet "success" and is dropped.
  if (input.botcheck || now - input.startedAt < MIN_FILL_MS) return { ok: true };
  if (recentSends(now).length >= MAX_PER_WINDOW) return { ok: false, error: "Too many notes in a short time. Please try again in a few minutes." };
  const checked = validate(input);
  if (!checked.ok) return { ok: false, error: "Please check the highlighted fields.", fields: checked.errors };
  const { message, name, email, phone, topic } = checked.value;
  const subject = `New website note — ${topic ? topicLabel[topic] : "A note"} — StudioBench`;
  if (!ACCESS_KEY) {
    if (dev) {
      console.info("[contact] NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY not set; note logged instead:", { subject, name, email, phone, message });
      return { ok: true };
    }
    return { ok: false, error: "The contact form isn’t configured yet." };
  }
  const token = await recaptchaToken("contact").catch(() => "");
  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: ACCESS_KEY, subject, from_name: name, replyto: email,
        name, email, phone, topic: topic ? topicLabel[topic] : "General", message,
        botcheck: false, ...(token ? { recaptcha_response: token } : {}),
      }),
      signal,
    });
    const data = (await res.json().catch(() => null)) as { success?: boolean; message?: string } | null;
    if (!res.ok || data?.success !== true) return { ok: false, error: "Delivery couldn’t be confirmed." };
  } catch (e) {
    if (signal.aborted) throw e;
    return { ok: false, error: "Delivery couldn’t be confirmed." };
  }
  rememberSend(now);
  return { ok: true };
}
