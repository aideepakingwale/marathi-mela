import "server-only";
import Stripe from "stripe";
import { db } from "./db";
import { decryptSecret } from "./crypto";

export async function getPaymentConfig() {
  return (
    (await db.paymentConfig.findUnique({ where: { id: 1 } })) ??
    (await db.paymentConfig.create({ data: { id: 1 } }))
  );
}

/** Simulated payments exist for local testing only. They are refused in production unless explicitly allowed. */
export function simulatedAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_SIMULATED_PAYMENTS === "true";
}

export async function stripeClient(): Promise<{ stripe: Stripe; webhookSecret: string | null } | null> {
  const cfg = await getPaymentConfig();
  if (cfg.provider !== "STRIPE" || !cfg.secretKeyEnc) return null;
  const stripe = new Stripe(decryptSecret(cfg.secretKeyEnc), { maxNetworkRetries: 2, timeout: 20_000 });
  return { stripe, webhookSecret: cfg.webhookSecretEnc ? decryptSecret(cfg.webhookSecretEnc) : null };
}

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Validates that keys match the chosen mode, so test and live keys can't be mixed. */
export function checkStripeKeys(mode: "TEST" | "LIVE", keys: { publishableKey?: string; secretKey?: string; webhookSecret?: string }): string | null {
  const want = mode === "LIVE" ? "live" : "test";
  if (keys.publishableKey && !keys.publishableKey.startsWith(`pk_${want}_`)) return `Publishable key must start with pk_${want}_`;
  if (keys.secretKey && !(keys.secretKey.startsWith(`sk_${want}_`) || keys.secretKey.startsWith(`rk_${want}_`)))
    return `Secret key must start with sk_${want}_ or rk_${want}_`;
  if (keys.webhookSecret && !keys.webhookSecret.startsWith("whsec_")) return "Webhook signing secret must start with whsec_";
  return null;
}
