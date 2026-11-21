// Persisted state for the "Use a passkey" offer shown to seed-phrase users.
// The whole point is to NOT keep bothering them: once they dismiss it, or once
// we learn their authenticator can't store a largeBlob, or once they've
// migrated, we never surface the nudge again (an opt-in entry stays in Account).

const KEY = "nacho.passkey.offer";

export type OfferState = "" | "dismissed" | "unsupported" | "done";

export function getOfferState(): OfferState {
  try {
    return (localStorage.getItem(KEY) as OfferState) || "";
  } catch {
    return "";
  }
}

export function setOfferState(state: OfferState): void {
  try {
    if (state) localStorage.setItem(KEY, state);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode / blocked storage — fine, we just re-offer next time */
  }
}

// Should the dashboard nudge appear at all? (Still gated at runtime on a
// platform authenticator being available — see PasskeyOffer.)
export function offerDismissedOrDone(): boolean {
  const s = getOfferState();
  return s === "dismissed" || s === "unsupported" || s === "done";
}
