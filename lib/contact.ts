/**
 * Contact form: shared field rules (browser and API route use the same checks) and copy.
 */
export const TOPICS = ["build", "design", "other"] as const;
export type Topic = (typeof TOPICS)[number];

export const LIMITS = { message: 6000, name: 120, email: 254, phone: 50 } as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9+()\-.\s]*$/;

export type Letter = { message: string; name: string; email: string; phone: string; topic: Topic | null };
export type FieldErrors = Partial<Record<keyof Letter, string>>;

/** The three steps the rail tracks: a note, a signature, a way to reply. */
export function steps(l: Pick<Letter, "message" | "name" | "email">): [boolean, boolean, boolean] {
  return [!!l.message.trim(), !!l.name.trim(), EMAIL.test(l.email.trim())];
}

/** Validate untrusted input. Returns cleaned values or field errors. */
export function validate(input: Record<string, unknown>): { ok: true; value: Letter } | { ok: false; errors: FieldErrors } {
  const str = (k: string) => (typeof input[k] === "string" ? (input[k] as string).trim() : "");
  const value: Letter = {
    message: str("message"),
    name: str("name"),
    email: str("email"),
    phone: str("phone"),
    topic: TOPICS.includes(input.topic as Topic) ? (input.topic as Topic) : null,
  };
  const errors: FieldErrors = {};
  if (!value.message) errors.message = copy.blankMessage;
  else if (value.message.length > LIMITS.message) errors.message = "That note is a little long. Please keep it under 6,000 characters.";
  if (!value.name) errors.name = copy.blankName;
  else if (value.name.length > LIMITS.name) errors.name = "Please shorten your name.";
  if (!EMAIL.test(value.email) || value.email.length > LIMITS.email) errors.email = "Please add an email address I can reply to.";
  if (value.phone.length > LIMITS.phone || !PHONE.test(value.phone)) errors.phone = "Numbers, spaces and + ( ) - only.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export const topicLabel: Record<Topic, string> = { build: "An app or site", design: "A design", other: "Something else" };

export const copy = {
  eyebrow: "Contact / 04",
  aside: "No finished brief required.",
  title: "Start with a few lines.",
  intro: "A product, a site, or an idea still taking shape. Tell me what you’re building.",
  chat: ["Got an idea?", "It isn’t finished yet.", "Perfect. Start there."],
  skip: "Write now ↗",
  label: "Correspondence / 01",
  choose: "What’s on your mind?",
  steps: ["Your note", "Your signature", "A way to reply"],
  progress: "Letter progress",
  to: "To",
  recipient: "Eldo Jr.",
  from: "From",
  draft: "In progress",
  ready: "Ready when you are",
  general: "An open conversation",
  topicPrefix: "Regarding",
  greeting: "Dear Eldo,",
  closing: "Best,",
  name: "Your name",
  email: "Reply to",
  phone: "Phone",
  optional: "Optional",
  emailPlaceholder: "you@example.com",
  phonePlaceholder: "+91",
  placeholders: {
    build: "I want to build something…\nWhat it does, who it’s for, and where it stands today.",
    design: "I need help with a design…\nThe product, the people using it, and what isn’t working yet.",
    other: "I’ve been thinking about…\nA collaboration, a question, or something that doesn’t fit a box.",
    open: "I’ve been thinking about…\nAn idea, a product, a possibility. A few lines are enough to begin.",
  } as Record<Topic | "open", string>,
  notes: {
    idle: "A rough idea is a fine place to start.",
    message: "No pitch deck needed. This is going well.",
    name: "Nice to meet you.",
    email: "Where should the reply go?",
    phone: "Optional. Email works just as well.",
    ready: "There it is: a beginning.",
  },
  submit: "Send this note",
  sendReady: "Ready when you are.",
  sending: "Sending your note…",
  consent: "By sending this form, you agree that these details are used only to reply to this message.",
  recaptcha: "Protected by reCAPTCHA. Google’s Privacy Policy and Terms of Service apply.",
  blankMessage: "Please write a few words about your idea.",
  blankName: "Please add your name.",
  error: "The note couldn’t be delivered. It’s still here: try again, or email me directly.",
  retry: "Try sending again",
  emailDirect: "Write by email",
  sentLabel: "Correspondence / Sent",
  thankYou: "Thank you for writing.",
  sentTitle: "Note received.",
  sentText: "Your note is on its way. I’ll reply soon.",
  sentTo: "I’ll reply to",
  sentAside: "Delivered. Nothing else to do.",
  back: "Explore the work",
  another: "Write another note",
  direct: "Prefer email? Write directly.",
};
