import React, { memo, useId, useMemo } from "react";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { keynameAvatarSvg } from "@/ui/keynameAvatar";

// The single source of the keyname-avatar look (used in the list, handle screen,
// Shop and Resolve so it stays consistent): the deterministic `avatar-v1` seal —
// a gradient wax-seal disc whose color, petals and code ring are derived from the
// name, so the same name always draws the same avatar on web, iOS and Android (see
// keynameAvatar.ts / SPEC). Rendered via react-native-svg (already a dep), which
// shares the exact TS core the web uses, so the two match by construction.
//
// `radius` is accepted for call-site compatibility but ignored: generated avatars
// always use the seal shape (they are never clipped to a circle/square), per spec.
export const Avatar = memo(function Avatar({
  handle,
  size = 44,
}: {
  handle: string;
  size?: number;
  radius?: number | "50%";
}) {
  // Unique id prefix per instance so the gradient ids in each SVG don't collide
  // when several avatars render on one screen (RNSVG shares an id registry).
  const prefix = "kn" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const xml = useMemo(() => keynameAvatarSvg(handle, size, prefix), [handle, size, prefix]);
  // The explicit-sized View gives an intrinsic size that `SvgXml` alone does not
  // report, so native `<RNHostView matchContents>` hosts (the profile/manage
  // headers) measure it instead of collapsing to 0×0.
  return (
    <View style={{ width: size, height: size }}>
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
});
