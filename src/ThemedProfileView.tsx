import React from "react";
import { ThemedProfileNative } from "@/ui/ThemedProfileNative";
import { ResolvedHandle } from "@/fabricResolver";
import type { TintTokens } from "@/profileTint";

export type ThemedProfileViewProps = {
  result: ResolvedHandle;
  tokens: TintTokens;
  immersive?: boolean;
  onBack?: () => void;
  // Suppress the immersive back button + native header entirely, so a caller can
  // overlay its own chrome (e.g. the theme-editor's X / ✓ controls).
  hideBack?: boolean;
  // Hide the header avatar + name (keeping their space) while the resolve loader
  // lands its identical seal on top of them; cleared the moment it lands.
  hideHeader?: boolean;
};

// Default (Android / web): keep the RN renderer. iOS overrides this with the
// native SwiftUI view (ThemedProfileView.ios.tsx); Android gets its native
// Compose version later and this fallback is the parity reference until then.
export function ThemedProfileView(props: ThemedProfileViewProps) {
  return <ThemedProfileNative {...props} />;
}
