"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FocusEvent } from "react";
import {
  CONTACT_LIMITS,
  ContactFieldsSchema,
  toFieldErrors,
  type FieldErrors,
} from "@/domain/contact/contact.schema";
import { Button, ButtonLink } from "../ui/button";
import { BotCheck } from "./bot-check";
import { ErrorSummary, type SummaryItem } from "./error-summary";
import { useContactForm } from "./use-contact-form";

const FIELD_LABELS = { name: "name", email: "email", message: "message", turnstileToken: "bot-check" } as const;
const GENERIC = "Your message could not be sent.";

/**
 * Behavior (SCREEN_FLOWS.md F3): validate on blur after first touch and on submit; failed
 * submit shows a focused error summary plus inline errors; values are never cleared on
 * error; pending uses aria-disabled; success replaces the form and moves focus.
 */
export function ContactForm({ fallbackEmail, siteKey }: { fallbackEmail: string; siteKey: string | undefined }) {
  const [state, dispatch] = useContactForm();
  const [messageLength, setMessageLength] = useState(0);
  const token = useRef<string | null>(null);
  const idempotencyKey = useRef<string>(crypto.randomUUID());
  const summaryRef = useRef<HTMLDivElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const [botUnavailable, setBotUnavailable] = useState(false);

  useEffect(() => {
    if (state.summaryTick > 0) summaryRef.current?.focus();
  }, [state.summaryTick]);
  useEffect(() => {
    if (state.failureTick > 0) failureRef.current?.focus();
  }, [state.failureTick]);
  useEffect(() => {
    if (state.status === "success") successRef.current?.focus();
  }, [state.status]);

  const touched = useRef(new Set<string>());
  function validateOne(name: "name" | "email" | "message", value: string) {
    const parsed = ContactFieldsSchema.shape[name].safeParse(value);
    dispatch({ type: "field", name, message: parsed.success ? undefined : parsed.error.issues[0]?.message });
  }
  function onBlur(e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const name = e.target.name as "name" | "email" | "message";
    touched.current.add(name);
    validateOne(name, e.target.value);
  }
  function onInput(e: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const name = e.currentTarget.name as "name" | "email" | "message";
    if (name === "message") setMessageLength(e.currentTarget.value.length);
    if (touched.current.has(name)) validateOne(name, e.currentTarget.value);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state.status === "submitting") return;
    const data = new FormData(e.currentTarget);
    const values = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
    };

    const parsed = ContactFieldsSchema.safeParse(values);
    const errors: FieldErrors = parsed.success ? {} : toFieldErrors(parsed.error);
    if (siteKey && !token.current) errors.turnstileToken = "Complete the check before sending";
    if (Object.keys(errors).length > 0) {
      dispatch({ type: "invalid", errors });
      return;
    }

    dispatch({ type: "submitting" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey.current },
        body: JSON.stringify({
          ...values,
          turnstileToken: token.current ?? "dev-noop",
          website: String(data.get("website") ?? ""),
        }),
      });
      const body: { code?: string; message?: string; errors?: FieldErrors } = await res.json().catch(() => ({}));

      if (res.ok) {
        idempotencyKey.current = crypto.randomUUID();
        token.current = null;
        dispatch({ type: "success" });
      } else if (res.status === 422 && body.errors) {
        dispatch({ type: "invalid", errors: body.errors });
      } else if (res.status === 429) {
        dispatch({ type: "failed", failure: { message: body.message ?? "Too many attempts. Please try again in a moment." }, resetBot: false });
      } else {
        // 400 bot check, 502, 503, 500: the single-use token may be consumed, so reset the widget.
        token.current = null;
        dispatch({ type: "failed", failure: { message: body.message ?? GENERIC }, resetBot: true });
      }
    } catch {
      token.current = null;
      dispatch({ type: "failed", failure: { message: "The network request failed." }, resetBot: true });
    }
  }

  if (state.status === "success") {
    return (
      <div className="notice notice-success stack" role="status">
        <h2 ref={successRef} tabIndex={-1}>
          Message sent
        </h2>
        <p>Thanks for reaching out. I will reply to the email address you provided.</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/projects" variant="secondary">
            See projects
          </ButtonLink>
          <Button type="button" variant="tertiary" onClick={() => dispatch({ type: "reset" })}>
            Send another message
          </Button>
        </div>
      </div>
    );
  }

  const pending = state.status === "submitting";
  const summary: SummaryItem[] = (Object.keys(state.errors) as (keyof FieldErrors)[]).map((k) => ({
    id: FIELD_LABELS[k],
    message: state.errors[k] ?? "",
  }));

  return (
    <form
      key={state.formKey}
      className="form"
      noValidate
      aria-busy={pending}
      onSubmit={onSubmit}
      aria-describedby={pending ? "form-status" : undefined}
    >
      {summary.length > 0 && state.summaryTick > 0 && <ErrorSummary items={summary} headingRef={summaryRef} />}

      {state.failure && (
        <div ref={failureRef} className="notice notice-error stack" tabIndex={-1} role="alert">
          <h2>Message not sent</h2>
          <p>{state.failure.message}</p>
          <p>
            You can also email me directly at{" "}
            <a className="link" href={`mailto:${fallbackEmail}`}>
              {fallbackEmail}
            </a>
            . What you typed is still in the form.
          </p>
        </div>
      )}

      <div className="field">
        <label className="label" htmlFor="name">
          Name (required)
        </label>
        <input
          id="name"
          name="name"
          className="input"
          autoComplete="name"
          aria-invalid={state.errors.name ? true : undefined}
          aria-describedby={state.errors.name ? "name-error" : undefined}
          onBlur={onBlur}
          onInput={onInput}
        />
        {state.errors.name && (
          <p id="name-error" className="field-error">
            {state.errors.name}
          </p>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor="email">
          Email (required)
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className="input"
          autoComplete="email"
          aria-invalid={state.errors.email ? true : undefined}
          aria-describedby={state.errors.email ? "email-error" : undefined}
          onBlur={onBlur}
          onInput={onInput}
        />
        {state.errors.email && (
          <p id="email-error" className="field-error">
            {state.errors.email}
          </p>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor="message">
          Message (required)
        </label>
        <textarea
          id="message"
          name="message"
          className="input"
          rows={6}
          aria-invalid={state.errors.message ? true : undefined}
          aria-describedby={["message-hint", state.errors.message ? "message-error" : ""].filter(Boolean).join(" ")}
          onBlur={onBlur}
          onInput={onInput}
        />
        <p id="message-hint" className="hint">
          {messageLength > CONTACT_LIMITS.messageMax * 0.9
            ? `${CONTACT_LIMITS.messageMax - messageLength} characters remaining`
            : `${CONTACT_LIMITS.messageMin} to ${CONTACT_LIMITS.messageMax} characters`}
        </p>
        {state.errors.message && (
          <p id="message-error" className="field-error">
            {state.errors.message}
          </p>
        )}
      </div>

      {/* Honeypot: hidden from people and assistive tech, never tabbable. */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {siteKey && (
        <div className="field">
          <BotCheck
            siteKey={siteKey}
            resetKey={state.botResetKey}
            onToken={(t) => {
              token.current = t;
            }}
            onUnavailable={() => setBotUnavailable(true)}
          />
          {state.errors.turnstileToken && <p className="field-error">{state.errors.turnstileToken}</p>}
          {botUnavailable && (
            <p className="field-error">
              The verification check could not load. Please email{" "}
              <a className="link" href={`mailto:${fallbackEmail}`}>
                {fallbackEmail}
              </a>{" "}
              instead.
            </p>
          )}
        </div>
      )}

      <div>
        <Button type="submit" variant="primary" size="lg" full pending={pending}>
          {pending ? "Sending…" : "Send message"}
        </Button>
        <p id="form-status" className="sr-only" role="status" aria-live="polite">
          {pending ? "Sending your message" : ""}
        </p>
      </div>

      <p className="hint">
        Your message is emailed to me and not stored. See the{" "}
        <Link className="link" href="/privacy">
          privacy note
        </Link>
        .
      </p>
    </form>
  );
}
