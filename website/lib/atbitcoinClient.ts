// Browser client for the atbitcoin purchase flow — all calls go to our
// same-origin proxy (/api/atbitcoin/*), so the session cookie rides along
// automatically. See lib/atbitcoin.ts (the proxy) + the integration guide.

export type SpaceMatch = {
  status: string; // "available" | "taken" | …
  handle: string;
  price?: number; // cents USD
  script_pubkey?: string;
};

export type ClaimCode = { handle: string; token: string; short_code: string };
export type CheckoutResult = { checkout_url: string; codes: ClaimCode[] };

const base = "/api/atbitcoin";

async function j<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const msg =
      (data as { error?: string; message?: string })?.message ??
      (data as { error?: string })?.error ??
      text ??
      `Request failed (${res.status})`;
    throw Object.assign(new Error(msg), { status: res.status, data });
  }
  return data as T;
}

export type Namespace = { tld: string; free: boolean }; // free = partner free claims allowed

// The registrar's namespaces (suffixes), with the per-TLD free-claim flag.
export async function fetchNamespaces(): Promise<Namespace[]> {
  try {
    const res = await fetch(`${base}/namespaces`);
    const data = await j<{ namespaces?: { tld?: string; partner_free_claims_allowed?: boolean }[] }>(res);
    return (data.namespaces ?? [])
      .filter((n): n is { tld: string; partner_free_claims_allowed?: boolean } => typeof n.tld === "string")
      .map((n) => ({ tld: n.tld, free: !!n.partner_free_claims_allowed }));
  } catch {
    return [];
  }
}

export async function searchHandles(q: string): Promise<SpaceMatch[]> {
  const res = await fetch(`${base}/search?q=${encodeURIComponent(q)}`);
  const data = await j<{ matches?: SpaceMatch[] }>(res);
  return Array.isArray(data.matches) ? data.matches : [];
}

export async function cartAdd(space: string): Promise<void> {
  await j(await fetch(`${base}/cart/add`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ space }),
  }));
}

export async function cartRemove(space: string): Promise<void> {
  await j(await fetch(`${base}/cart/remove?space=${encodeURIComponent(space)}`, {
    method: "DELETE",
  }));
}

export async function cartCount(): Promise<number> {
  try {
    const data = await j<{ count?: number }>(await fetch(`${base}/cart/count`));
    return typeof data.count === "number" ? data.count : 0;
  } catch {
    return 0;
  }
}

export type PayMethod = "stripe" | "lightning" | "bitcoin";

export async function checkout(
  method: PayMethod,
  opts: { email?: string; returnUrl?: string } = {},
): Promise<CheckoutResult> {
  // return_url sends the buyer back to our own /checkout/success after payment
  // (atbitcoin appends ?bp_invoice= for Lightning/BTC or ?session_id= for Stripe;
  // a disallowed/non-https URL is silently dropped → they land on atbitcoin's
  // success page instead, which our pending-claims flow still handles).
  const body: Record<string, string> = {};
  if (opts.email) body.email = opts.email;
  if (opts.returnUrl) body.return_url = opts.returnUrl;
  const res = await fetch(`${base}/cart/checkout-${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return j<CheckoutResult>(res);
}

export type ClaimOutcome =
  | { ok: true; handle: string; status: string }
  | { ok: false; error: string; status: number };

// Bind a paid handle to our key. Mirrors the app's claimCode(): the code can
// only be redeemed once its payment has settled (402 until then; 409 if already
// redeemed).
export async function claimCode(code: string, scriptPubkey: string): Promise<ClaimOutcome> {
  try {
    const res = await fetch(`${base}/claim-code`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, script_pubkey: scriptPubkey }),
    });
    const text = await res.text();
    let data: { handle?: string; status?: string; error?: string } = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      /* non-JSON */
    }
    if (res.ok && typeof data.handle === "string") {
      return { ok: true, handle: data.handle, status: data.status ?? "taken" };
    }
    return { ok: false, error: data.error ?? "Failed to redeem code", status: res.status };
  } catch {
    return { ok: false, error: "Network error", status: 0 };
  }
}
