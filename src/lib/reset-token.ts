// Password reset tokens. The guest gets the random token in their email; the database keeps only its SHA-256 hash.
import { createHash, randomBytes } from "node:crypto";

export const RESET_MINUTES = 60;
/** At most this many reset emails per account per hour, so the form can't be used to flood someone's inbox. */
export const RESETS_PER_HOUR = 3;

export function newResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function resetUrl(appUrl: string, token: string): string {
  return `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
}
