"use client";

import { PendingProvider, useStickyAction } from "@/components/sticky-action";
import { joinWaitlistAction } from "./interest-actions";
import { FormMessage, SubmitButton } from "@/components/form";

type Opt = { value: string; label: string };

export function WaitlistForm({ festivalId, sittings, offerings, already }: { festivalId: string; sittings: Opt[]; offerings: Opt[]; already: string[] }) {
  const { state, pending, ready, formProps } = useStickyAction(joinWaitlistAction);
  const e = state.errors ?? {};
  return (
    <form {...formProps} className="mt-3 space-y-3">
      <PendingProvider value={pending} ready={ready}>
      {already.length > 0 && !state.ok && <p className="notice-ok text-sm">You’re already on this waitlist. Sending again updates your request.</p>}
      <FormMessage message={state.message} ok={state.ok} />
      <input type="hidden" name="festivalId" value={festivalId} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div>
          <label htmlFor="w-offering" className="field-label">Interested in</label>
          <select id="w-offering" name="offering" className="input">
            <option value="ANY">Any seat</option>
            {offerings.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="w-sitting" className="field-label">Sitting</label>
          <select id="w-sitting" name="sittingId" className="input">
            <option value="">Either sitting</option>
            {sittings.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="w-party" className="field-label">People</label>
          <input id="w-party" name="partySize" type="number" min={1} max={20} defaultValue={2} className="input" aria-invalid={!!e.partySize} />
          {e.partySize && <p className="field-error">{e.partySize}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="w-note" className="field-label">Note (optional)</label>
        <input id="w-note" name="note" className="input" placeholder="e.g. happy to share a table" />
      </div>
      <SubmitButton className="btn btn-secondary w-full" pendingText="Saving…">Register interest</SubmitButton>
    </PendingProvider>
    </form>
  );
}
