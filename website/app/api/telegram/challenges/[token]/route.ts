import { NextResponse, type NextRequest } from "next/server";
import { notaryConfigured, store, attestationView } from "@/lib/notary/service";

// Poll a Telegram challenge. While the user hasn't acted it returns
// { status: "pending" | "opened" }; on confirm { status: "linked", attestation }
// (the signed notary proof to attach); on cancel/timeout "declined"/"expired".
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  if (!notaryConfigured()) {
    return NextResponse.json(
      { error: "platform_disabled", message: "Telegram verification isn't configured." },
      { status: 503 },
    );
  }
  const { token } = await params;
  const state = await store().status(token);
  if (!state) return NextResponse.json({ status: "expired" });
  switch (state.tag) {
    case "pending":
      return NextResponse.json({ status: "pending" });
    case "opened":
      return NextResponse.json({ status: "opened" });
    case "declined":
      return NextResponse.json({ status: "declined" });
    case "linked":
      return NextResponse.json({
        status: "linked",
        attestation: attestationView(state.attestation),
      });
  }
}
