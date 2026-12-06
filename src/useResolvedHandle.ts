import { useEffect, useState } from "react";
import { useResolveLive } from "@spacesprotocol/fabric-core/react";
import { getReadyClient, badgeOf } from "@/fabric";
import { liveZoneToResolved, type ResolvedHandle } from "@/fabricResolver";

// Reactive, stale-while-revalidate resolution for a handle that's a prop/param
// (fabric 0.2.14 useResolveLive). Paints the first verified zone (`stale`),
// then swaps to the freshness-confirmed one. Re-renders as relays respond and
// cancels on unmount / handle change — the counterpart to the imperative
// resolveHandleLive used by the submit-driven resolve tab.
//
// The underlying hook needs the trust-initialised client; we gate on it (null
// handle until ready, which the hook treats as a no-op) so no resolve fires
// before anchors are pinned.
export type LiveResolvedHandle = {
  result: ResolvedHandle | null;
  phase: "resolving" | "optimistic" | "confirmed" | "not_found" | "error";
  stale: boolean;
  changed: boolean | null;
  error: Error | null;
};

export function useResolvedHandleLive(handle: string | null): LiveResolvedHandle | null {
  const [client, setClient] = useState<Awaited<ReturnType<typeof getReadyClient>> | null>(null);
  useEffect(() => {
    let active = true;
    getReadyClient()
      .then((c) => active && setClient(c))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // useResolveLive only touches `fabric` once `handle` is truthy, so passing the
  // not-yet-ready client with a null handle is safe (it no-ops until both land).
  const state = useResolveLive(client as never, client ? handle : null);
  if (!state) return null;
  return {
    result: liveZoneToResolved(state.zone, badgeOf),
    phase: state.phase,
    stale: state.stale,
    changed: state.changed,
    error: state.error,
  };
}
