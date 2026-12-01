import { requireAdmin } from "@/lib/auth";
import { appUrl, getPaymentConfig, simulatedAllowed } from "@/lib/payments";
import { penceToPoundsInput } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton } from "@/components/form";
import { clearStripeKeysAction, savePaymentConfigAction, testStripeAction } from "../booking-payment-actions";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  await requireAdmin();
  const cfg = await getPaymentConfig();
  const webhookUrl = `${appUrl()}/api/stripe/webhook`;
  const hasKeys = !!cfg.secretKeyEnc;

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-3xl">Payment settings</h1>
        <p className="text-muted">Guests pay by card on Stripe Checkout. Card details never touch this website.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-sm text-muted">Provider</p><p className="text-xl font-bold">{cfg.provider === "STRIPE" ? "Stripe" : "Test payments"}</p></div>
        <div className="card p-4"><p className="text-sm text-muted">Mode</p><p className={`text-xl font-bold ${cfg.mode === "LIVE" ? "text-leaf" : "text-saffron"}`}>{cfg.mode === "LIVE" ? "Live" : "Test"}</p></div>
        <div className="card p-4"><p className="text-sm text-muted">Secret key</p><p className="text-xl font-bold">{hasKeys ? `•••• ${cfg.secretKeyLast4}` : "Not set"}</p></div>
      </div>

      {cfg.provider === "SIMULATED" && (
        <p className="notice">Test payments are on: bookings are confirmed with a pretend payment and no money is taken.
          {simulatedAllowed() ? " This only works on a development server." : " They are blocked on this live server, so switch to Stripe."}</p>
      )}

      <ActionForm action={savePaymentConfigAction} labels={{ publishableKey: "Publishable key", secretKey: "Secret key", webhookSecret: "Webhook secret", bookingFee: "Booking fee", holdMinutes: "Hold time", provider: "Provider" }} className="card card-kath p-6 space-y-5">
        <fieldset className="space-y-4">
          <legend className="text-xl font-display text-maroon">Provider</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="provider" label="Take payments with" defaultValue={cfg.provider} options={[{ value: "STRIPE", label: "Stripe (cards, Apple Pay, Google Pay)" }, { value: "SIMULATED", label: "Test payments (no money taken)" }]} />
            <Select name="mode" label="Stripe mode" defaultValue={cfg.mode} options={[{ value: "TEST", label: "Test mode" }, { value: "LIVE", label: "Live mode (real money)" }]} />
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-xl font-display text-maroon">Stripe keys</legend>
          <p className="text-sm text-muted">From the Stripe dashboard, under Developers → API keys. Keys are stored encrypted and are never shown again. Leave a box empty to keep the saved key.</p>
          <Field name="publishableKey" label="Publishable key" defaultValue={cfg.publishableKey ?? ""} placeholder="pk_test_…" autoComplete="off" spellCheck={false} />
          <Field name="secretKey" label="Secret key" type="password" placeholder={hasKeys ? `Saved (ends ${cfg.secretKeyLast4})` : "sk_test_… or rk_test_…"} autoComplete="new-password" spellCheck={false} hint="A restricted key (rk_) with Checkout and Refunds write access is safest" />
          <Field name="webhookSecret" label="Webhook signing secret" type="password" placeholder={cfg.webhookSecretEnc ? "Saved" : "whsec_…"} autoComplete="new-password" spellCheck={false} />
          <div className="notice text-sm">
            <p className="font-semibold">Webhook endpoint</p>
            <p>In Stripe, add an endpoint for <code className="break-all bg-white px-1 rounded">{webhookUrl}</code> and send these events:
              <code> checkout.session.completed</code>, <code>checkout.session.async_payment_succeeded</code>, <code>checkout.session.expired</code>, <code>charge.refunded</code>.</p>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-xl font-display text-maroon">Fees, VAT and seat holds</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="bookingFee" label="Booking fee per booking (£)" type="number" step="0.01" min="0" defaultValue={penceToPoundsInput(cfg.bookingFeePence)} hint="0 for no fee. Shown before payment." />
            <Field name="holdMinutes" label="Hold seats during checkout (minutes)" type="number" min={30} max={120} defaultValue={cfg.holdMinutes} hint="Stripe needs at least 30" />
            <Field name="vatNumber" label="VAT number (if registered)" defaultValue={cfg.vatNumber ?? ""} placeholder="GB123456789" />
          </div>
          <Checkbox name="pricesIncludeVat" label="Prices include VAT" defaultChecked={cfg.pricesIncludeVat} />
        </fieldset>
        <SubmitButton>Save payment settings</SubmitButton>
      </ActionForm>

      <div className="flex flex-wrap gap-3 items-start">
        <ActionForm action={testStripeAction} className="space-y-2"><SubmitButton className="btn btn-secondary" pendingText="Checking…">Test Stripe connection</SubmitButton></ActionForm>
        {hasKeys && <form action={clearStripeKeysAction}><button className="btn btn-danger">Remove saved Stripe keys</button></form>}
      </div>
      <p className="text-xs text-muted">Last changed {formatDateTime(cfg.updatedAt)}.</p>
    </div>
  );
}
