import { NextResponse, type NextRequest } from "next/server";
import { topicLabel, validate } from "../../../lib/contact";

/**
 * POST /api/contact: validate, filter bots, verify reCAPTCHA v3, then deliver the note.
 *
 * Environment:
 *   RECAPTCHA_SECRET_KEY    server key for reCAPTCHA v3 (required in production)
 *   RECAPTCHA_MIN_SCORE     0..1, default 0.5
 *   WEB3FORMS_ACCESS_KEY    delivery to your inbox (required in production)
 * In development, missing keys are logged and the note is printed to the server console.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIN_FILL_MS = 3000; // a person can't write a note faster than this
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>(); // best-effort, per server instance

const json = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const dev = process.env.NODE_ENV !== "production";

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

async function verifyRecaptcha(token: string, ip: string) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    if (dev) { console.warn("[contact] RECAPTCHA_SECRET_KEY not set; skipping verification in development."); return true; }
    return false;
  }
  if (!token) return false;
  const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { success?: boolean; score?: number; action?: string };
  const min = Number(process.env.RECAPTCHA_MIN_SCORE ?? 0.5);
  return data.success === true && data.action === "contact" && (data.score ?? 0) >= min;
}

export async function POST(req: NextRequest) {
  if (!req.headers.get("content-type")?.includes("application/json")) return json(415, { ok: false, error: "Unsupported content type." });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  if (rateLimited(ip)) return json(429, { ok: false, error: "Too many notes in a short time. Please try again in a few minutes." });

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 20_000) return json(413, { ok: false, error: "Message too large." });
    body = JSON.parse(text);
  } catch {
    return json(400, { ok: false, error: "Invalid request." });
  }

  // Bots: a filled honeypot or an impossibly fast submission gets a quiet "success" and is dropped.
  const startedAt = Number(body.startedAt);
  if (body.botcheck || !Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS) return json(200, { ok: true });

  const checked = validate(body);
  if (!checked.ok) return json(422, { ok: false, error: "Please check the highlighted fields.", fields: checked.errors });

  try {
    if (!(await verifyRecaptcha(typeof body.token === "string" ? body.token : "", ip)))
      return json(403, { ok: false, error: "Couldn’t confirm this came from a person. Please try again, or email me directly." });
  } catch {
    return json(502, { ok: false, error: "Verification is unavailable right now." });
  }

  const { message, name, email, phone, topic } = checked.value;
  const subject = `New website note — ${topic ? topicLabel[topic] : "A note"} — StudioBench`;
  const key = process.env.WEB3FORMS_ACCESS_KEY;
  if (!key) {
    if (dev) {
      console.info("[contact] WEB3FORMS_ACCESS_KEY not set; note logged instead:\n", { subject, name, email, phone, message });
      return json(200, { ok: true });
    }
    return json(503, { ok: false, error: "The contact form isn’t configured yet." });
  }

  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ access_key: key, subject, from_name: name, replyto: email, name, email, phone, topic: topic ? topicLabel[topic] : "General", message }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
    if (!res.ok || data?.success !== true) throw new Error("not confirmed");
  } catch {
    return json(502, { ok: false, error: "Delivery couldn’t be confirmed." });
  }
  return json(200, { ok: true });
}
