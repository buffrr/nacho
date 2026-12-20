import React from "react";
import { Stack } from "expo-router";
import { appMenuLeftItems } from "@/ui/appMenu";
import { useLogout } from "@/ui/useLogout";
import { headerLeftItemsOption } from "@/ui/androidHeaderItems";

// The Scan screen is a full-bleed camera, so the header is transparent and its
// tint is forced white (readable over the dark camera regardless of app theme).
export default function ScanTabLayout() {
  const logout = useLogout();
  const leftItems = React.useMemo(() => appMenuLeftItems("#FFFFFF", logout), [logout]);
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{
          title: "Scan",
          headerTransparent: true,
          headerShadowVisible: false,
          headerTintColor: "#FFFFFF",
          headerTitleStyle: { color: "#FFFFFF" },
          contentStyle: { backgroundColor: "#000000" },
          ...headerLeftItemsOption(leftItems, "#FFFFFF"),
        }}
      />
    </Stack>
  );
}
