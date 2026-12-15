"use client";

import { useMemo, type CSSProperties } from "react";
import { keynameAvatarDataUri } from "@/lib/keynameAvatar";

// The deterministic keyname avatar (avatar-v1) as a plain <img>, so the exact
// SVG the app and the native renderers produce is what the browser shows — the
// same name draws the same seal on web, iOS and Android (see lib/keynameAvatar).
// Rendered to a data URI to keep its gradient ids isolated from the page.
export function KeynameAvatar({
  name,
  size = 64,
  style,
  className,
}: {
  name: string;
  size?: number;
  style?: CSSProperties;
  className?: string;
}) {
  const src = useMemo(() => keynameAvatarDataUri(name, size), [name, size]);
  return (
    <img
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={className}
      style={{ display: "block", width: size, height: size, ...style }}
    />
  );
}
