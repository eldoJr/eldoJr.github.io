"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { DecodeText } from "../DecodeText";
import { BrandSymbol } from "../BrandMark";
import { TOPICS, copy, steps, topicLabel, validate, type FieldErrors, type Topic } from "../../lib/contact";
import { loadRecaptcha, recaptchaEnabled, recaptchaToken } from "../../lib/recaptcha";

type Status = "draft" | "sending" | "collected" | "sent" | "error";
type Field = "message" | "name" | "email" | "phone";
const EMPTY = { message: "", name: "", email: "", phone: "" };

const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7" /></svg>;
const D = ({ text, replay = false }: { text: string; replay?: boolean }) => <DecodeText text={text} duration={450} replay={replay} />;

/**
 * The letter: pick a topic, write a note, sign it, leave a reply address. The rail tracks the three
 * steps; on send the sheet lifts away and a receipt takes its place.
 */
export function Letter() {
  const [values, setValues] = useState({ ...EMPTY });
  const [topic, setTopic] = useState<Topic | null>(null);
  const [focus, setFocus] = useState<Field | null>(null);
  const [status, setStatus] = useState<Status>("draft");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [arrived, setArrived] = useState(false);
  const sheet = useRef<HTMLFieldSetElement>(null);
  const message = useRef<HTMLTextAreaElement>(null);
  const receipt = useRef<HTMLDivElement>(null);
  const startedAt = useRef(Date.now());
  const pending = useRef<AbortController | null>(null);
  const refocus = useRef(false);

  const done = steps(values);
  const count = done.filter(Boolean).length;
  const busy = status === "sending" || status === "collected";
  const sent = status === "sent";
  const note = count === 3 && !focus ? copy.notes.ready : copy.notes[focus ?? "idle"];

  useEffect(() => () => pending.current?.abort(), []);

  // The sheet slides up once it scrolls into view.
  useEffect(() => {
    if (sent) { setArrived(false); return; }
    const el = sheet.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setArrived(true); io.disconnect(); } }, { rootMargin: "0px 0px -60px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [sent]);

  // The note grows with its text.
  useLayoutEffect(() => {
    const el = message.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [values.message, topic, sent]);

  // After lifting away, show the receipt (or bring focus back to a fresh letter).
  useEffect(() => {
    if (status !== "collected") return;
    const t = window.setTimeout(() => { setStatus("sent"); setValues({ ...EMPTY }); }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 560);
    return () => clearTimeout(t);
  }, [status]);
  useEffect(() => {
    if (sent) { receipt.current?.focus({ preventScroll: true }); receipt.current?.scrollIntoView({ block: "start" }); }
    else if (refocus.current) { refocus.current = false; message.current?.focus({ preventScroll: true }); message.current?.scrollIntoView({ block: "center" }); }
  }, [sent]);

  const set = (k: Field, v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    if (status === "error") setStatus("draft");
  };
  const warm = () => { void loadRecaptcha(); };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending.current) return;
    const form = e.currentTarget;
    const checked = validate({ ...values, topic });
    // Mirror server rules in the native validity UI so the browser points at the first problem.
    for (const k of ["message", "name", "email", "phone"] as Field[]) {
      const el = form.elements.namedItem(k) as HTMLInputElement | null;
      el?.setCustomValidity(!checked.ok && checked.errors[k] ? checked.errors[k]! : "");
    }
    if (!checked.ok) { setErrors(checked.errors); form.reportValidity(); return; }
    const ctrl = new AbortController();
    pending.current = ctrl;
    setFailure("");
    setFocus(null);
    setStatus("sending");
    const timeout = window.setTimeout(() => ctrl.abort(), 20000);
    try {
      const token = await recaptchaToken("contact").catch(() => "");
      const botcheck = (form.elements.namedItem("botcheck") as HTMLInputElement).checked;
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...checked.value, token, botcheck, startedAt: startedAt.current }),
        signal: ctrl.signal,
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; fields?: FieldErrors } | null;
      if (pending.current !== ctrl) return;
      if (!res.ok || !data?.ok) {
        if (data?.fields) setErrors(data.fields);
        setFailure(data?.error || copy.error);
        setStatus("error");
        return;
      }
      setSentTo(checked.value.email);
      setStatus("collected");
    } catch {
      if (pending.current === ctrl) { setFailure(copy.error); setStatus("error"); }
    } finally {
      clearTimeout(timeout);
      if (pending.current === ctrl) pending.current = null;
    }
  };

  const fieldProps = (k: Field) => ({
    name: k,
    value: values[k],
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `letter-${k}-error` : undefined,
    onFocus: () => { setFocus(k); warm(); },
    onBlur: () => setFocus(null),
    onChange: (ev: { target: HTMLInputElement | HTMLTextAreaElement }) => { ev.target.setCustomValidity(""); set(k, ev.target.value); },
  });
  const ErrorText = ({ k }: { k: Field }) => (errors[k] ? <span id={`letter-${k}-error`} className="field-error">{errors[k]}</span> : null);

  return (
    <section className="studio" aria-label={sent ? copy.sentLabel : copy.label}>
      <aside className="rail">
        <p className="section-label"><D text={sent ? copy.sentLabel : copy.label} /></p>
        {!sent && (
          <>
            <nav className="progress" aria-label={copy.progress}>
              {copy.steps.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  disabled={busy}
                  data-complete={done[i]}
                  data-active={focus === (["message", "name", "email"] as Field[])[i]}
                  onClick={() => document.getElementById(["letter-message", "letter-name", "letter-email"][i])?.focus()}
                >
                  <span aria-hidden="true">0{i + 1}</span>
                  <span><D text={label} /></span>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7" /></svg>
                  <span className="sr-only">{done[i] ? " (done)" : ""}</span>
                </button>
              ))}
            </nav>
            <div className="progress-track" aria-hidden="true"><span style={{ width: `${(count / 3) * 100}%` }} /></div>
          </>
        )}
        <p className="margin-note" key={sent ? "sent" : note}><D text={sent ? copy.sentAside : note} replay /></p>
      </aside>

      {sent ? (
        <div className="receipt" ref={receipt} tabIndex={-1} aria-labelledby="letter-receipt-title">
          <div className="sheet-head">
            <span><D text={copy.sentLabel} /></span>
            <BrandSymbol />
          </div>
          <svg className="delivery-line" viewBox="0 0 600 100" aria-hidden="true">
            <path className="delivery-route" d="M1 50H455l44-36v72l-44-36h144" />
            <path d="m587 38 12 12-12 12" />
          </svg>
          <p className="receipt-kicker"><D text={copy.thankYou} /></p>
          <h2 id="letter-receipt-title"><D text={copy.sentTitle} /></h2>
          <p className="receipt-text" role="status"><D text={copy.sentText} /></p>
          {sentTo && <p className="receipt-address">{copy.sentTo}<br /><strong>{sentTo}</strong></p>}
          <div className="receipt-actions">
            <Link href="/work"><D text={copy.back} /><Arrow /></Link>
            <button type="button" onClick={() => { refocus.current = true; startedAt.current = Date.now(); setTopic(null); setSentTo(""); setStatus("draft"); }}>
              <D text={copy.another} />
            </button>
          </div>
        </div>
      ) : (
        <form className="letter-form" onSubmit={submit} aria-busy={busy} noValidate={false} onPointerEnter={warm}>
          <input className="contact-honey" type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <fieldset className="topics" disabled={busy}>
            <legend><D text={copy.choose} /></legend>
            <div>
              {TOPICS.map((t) => (
                <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic((c) => (c === t ? null : t))}>
                  <D text={topicLabel[t]} />
                  <span aria-hidden="true">{topic === t ? "−" : "+"}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset ref={sheet} className="sheet" data-letter-sheet="" data-arrived={arrived} data-collected={status === "collected"} disabled={busy}>
            <legend className="sr-only">{copy.label}</legend>
            <div className="sheet-head">
              <span><D text={copy.to} /><br /><strong><D text={copy.recipient} /></strong></span>
              <BrandSymbol />
            </div>
            <div className="subject-line">
              <span key={topic ?? "open"}><D text={topic ? `${copy.topicPrefix} / ${topicLabel[topic]}` : copy.general} replay /></span>
              <span>{String(count).padStart(2, "0")} / 03</span>
            </div>
            <p className="salutation"><D text={copy.greeting} /></p>

            <label htmlFor="letter-message" className="sr-only">{copy.steps[0]}</label>
            <div className="message-wrap">
              {!values.message && (
                <div className="message message-prompt" aria-hidden="true" key={topic ?? "open"}>
                  <D text={copy.placeholders[topic ?? "open"]} replay />
                </div>
              )}
              <textarea
                id="letter-message"
                ref={message}
                className="message prompt-input"
                required
                maxLength={6000}
                rows={5}
                placeholder={copy.placeholders[topic ?? "open"]}
                {...fieldProps("message")}
              />
            </div>
            <ErrorText k="message" />
            <p className="field-note" data-active={focus === "message"} aria-hidden="true">{focus === "message" && <D text={copy.notes.message} replay />}</p>

            <div className="signature" data-filled={!!values.name.trim()}>
              <p><D text={copy.closing} /></p>
              <label htmlFor="letter-name" className="sr-only">{copy.name}</label>
              <div className="input-wrap" data-field="name">
                {!values.name && <span className="input-prompt" aria-hidden="true"><D text={copy.name} replay /></span>}
                <input className="prompt-input" id="letter-name" type="text" required autoComplete="name" maxLength={120} placeholder={copy.name} {...fieldProps("name")} />
              </div>
              <ErrorText k="name" />
              <p className="field-note" data-active={focus === "name"} aria-hidden="true">{focus === "name" && <D text={copy.notes.name} replay />}</p>
            </div>

            <div className="reply-fields">
              <label htmlFor="letter-email">
                <span><D text={copy.email} /></span>
                <div className="input-wrap" data-field="email">
                  {!values.email && <span className="input-prompt" aria-hidden="true"><D text={copy.emailPlaceholder} replay /></span>}
                  <input className="prompt-input" id="letter-email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} inputMode="email" maxLength={254} placeholder={copy.emailPlaceholder} {...fieldProps("email")} />
                </div>
                <ErrorText k="email" />
                <span className="field-note" data-active={focus === "email"} aria-hidden="true">{focus === "email" && <D text={copy.notes.email} replay />}</span>
              </label>
              <label htmlFor="letter-phone">
                <span><D text={copy.phone} /><small><D text={copy.optional} /></small></span>
                <div className="input-wrap" data-field="phone">
                  {!values.phone && <span className="input-prompt" aria-hidden="true"><D text={copy.phonePlaceholder} replay /></span>}
                  <input className="prompt-input" id="letter-phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={50} placeholder={copy.phonePlaceholder} {...fieldProps("phone")} />
                </div>
                <ErrorText k="phone" />
                <span className="field-note" data-active={focus === "phone"} aria-hidden="true">{focus === "phone" && <D text={copy.notes.phone} replay />}</span>
              </label>
            </div>

            <div className="sheet-foot">
              <span><D text={copy.from} /> / {values.name.trim() || "—"}</span>
              <span><D text={count === 3 ? copy.ready : copy.draft} /></span>
            </div>
          </fieldset>

          <p className="send-ready" role="status">{count === 3 && status === "draft" ? copy.sendReady : ""}</p>
          <div className="send-row">
            <p>
              <D text={copy.consent} />
              {recaptchaEnabled() && <><br /><span className="recaptcha-note">{copy.recaptcha}</span></>}
            </p>
            <button className="send" type="submit" disabled={busy}>
              <span><D text={busy ? copy.sending : status === "error" ? copy.retry : copy.submit} replay={busy || status === "error"} /></span>
              <Arrow />
            </button>
          </div>
          {busy && <p className="delivery-status" role="status">{copy.sending}</p>}
          {status === "error" && (
            <div className="letter-error" role="alert">
              <p>{failure || copy.error}</p>
              <a href="mailto:eldomacuacua@gmail.com">{copy.emailDirect}<Arrow /></a>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
