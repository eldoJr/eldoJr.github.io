/** reCAPTCHA v3: load the script once on first interest, then fetch a token per submission. */
type Grecaptcha = { ready(cb: () => void): void; execute(key: string, opts: { action: string }): Promise<string> };
declare global { interface Window { grecaptcha?: Grecaptcha } }

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "";
let loading: Promise<Grecaptcha | null> | null = null;

export const recaptchaEnabled = () => !!SITE_KEY;

export function loadRecaptcha(): Promise<Grecaptcha | null> {
  if (!SITE_KEY) return Promise.resolve(null);
  return (loading ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(SITE_KEY)}`;
    s.async = true;
    s.onload = () => window.grecaptcha ? window.grecaptcha.ready(() => resolve(window.grecaptcha!)) : resolve(null);
    s.onerror = () => { loading = null; resolve(null); };
    document.head.append(s);
  }));
}

export async function recaptchaToken(action = "contact") {
  const g = await loadRecaptcha();
  return g ? g.execute(SITE_KEY, { action }) : "";
}
