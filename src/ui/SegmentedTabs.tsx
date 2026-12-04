import React from "react";
import { GlassTabs, type GlassTab } from "@/ui/GlassTabs";

// Default (Android / web): the custom glassy segmented control. iOS overrides
// this with the real native Picker(.segmented) in SegmentedTabs.ios.tsx.
export function SegmentedTabs<T extends string>(props: {
  tabs: GlassTab<T>[];
  value: T;
  onChange: (key: T) => void;
  dark?: boolean;
  textColor?: string;
}) {
  return <GlassTabs {...props} dark={props.dark ?? false} textColor={props.textColor ?? "#111111"} />;
}
