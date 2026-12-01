import "server-only";
import { db } from "./db";

// Sends email through Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM are set.
// Without them, emails are written to the email log only, so local testing needs no account.
// Sending never throws: a failed email must not undo a payment or a refund. Failures are logged and can be resent.

export type Attachment = { filename: string; content: string; contentType?: string };
export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: string;
  replyTo?: string | null;
  attachments?: Attachment[];
  bookingId?: string | null;
  userId?: string | null;
  /** Stops the same email going twice if a request is retried, e.g. `booking-confirmed-<id>`. */
  idempotencyKey?: string;
  /** Text to blank out of the logged copy, such as a password reset link, so admins never see it. */
  logRedact?: string[];
};
export type SendResult = { ok: boolean; status: "SENT" | "FAILED" | "LOGGED"; logId: string | null; error?: string };

export function emailSetup() {
  const apiKey = process.env.RESEND_API_KEY?.trim() || "";
  const from = process.env.EMAIL_FROM?.trim() || "";
  return { ready: Boolean(apiKey && from), provider: apiKey && from ? ("RESEND" as const) : ("NONE" as const), from, apiKey };
}

export async function sendEmail(m: OutgoingEmail): Promise<SendResult> {
  const setup = emailSetup();
  let status: SendResult["status"] = "LOGGED";
  let providerId: string | null = null;
  let error: string | undefined;

  if (!m.to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.to)) {
    status = "FAILED";
    error = "No valid email address";
  } else if (setup.ready) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${setup.apiKey}`,
          "Content-Type": "application/json",
          ...(m.idempotencyKey ? { "Idempotency-Key": m.idempotencyKey.slice(0, 256) } : {}),
        },
        body: JSON.stringify({
          from: setup.from,
          to: [m.to],
          subject: m.subject,
          html: m.html,
          text: m.text,
          ...(m.replyTo ? { reply_to: m.replyTo } : {}),
          ...(m.attachments?.length
            ? { attachments: m.attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content, "utf8").toString("base64"), ...(a.contentType ? { content_type: a.contentType } : {}) })) }
            : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (res.ok) {
        status = "SENT";
        providerId = body.id ?? null;
      } else {
        status = "FAILED";
        error = body.message ? `${res.status}: ${body.message}` : `Resend returned ${res.status}`;
      }
    } catch (e) {
      status = "FAILED";
      error = e instanceof Error ? e.message : "Could not reach Resend";
    }
  } else if (process.env.NODE_ENV === "production") {
    status = "FAILED";
    error = "Email is not set up: add RESEND_API_KEY and EMAIL_FROM";
  } else {
    console.info(`[email ${m.kind}] to ${m.to}: ${m.subject} (not sent: email is not set up; see Admin → Emails)`);
  }

  if (error) console.error(`email ${m.kind} to ${m.to} failed: ${error}`);
  const redact = (s: string) => (m.logRedact ?? []).reduce((acc, r) => (r ? acc.split(r).join("[link removed]") : acc), s);
  let logId: string | null = null;
  try {
    const log = await db.emailLog.create({
      data: {
        to: m.to, subject: m.subject, kind: m.kind, status, provider: setup.provider, providerId, error: error ?? null,
        html: redact(m.html), text: redact(m.text), attachments: m.attachments?.length ? JSON.stringify(m.attachments) : null,
        replyTo: m.replyTo ?? null, bookingId: m.bookingId ?? null, userId: m.userId ?? null,
      },
    });
    logId = log.id;
  } catch (e) {
    console.error("email log failed", e);
  }
  return { ok: status !== "FAILED", status, logId, error };
}
