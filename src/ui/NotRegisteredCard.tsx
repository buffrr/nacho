import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, Platform, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, router } from "expo-router";
import { BlurView } from "expo-blur";
import Svg, { Path } from "react-native-svg";
import { Avatar } from "@/ui/Avatar";
import { ActionFooter } from "@/ui/actionFooter";
import { fetchNamespaces, type Namespace } from "@/api";
import { useTheme } from "@/theme";

function priceLine(cents: number): string {
  const dollars = cents / 100;
  const s = Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
  return `${s} once. No renewals, ever.`;
}

// The "not registered" ending of the resolve loader (keyname-avatar-resolve-loader
// -spec): the keyname's own avatar lands on a card. If its namespace is one the
// registry actually offers, the card offers to register it (at the real price);
// otherwise it's simply "not found" — we can't register a space we don't run.
export function NotRegisteredCard({
  name,
  hideHeader = false,
  onBack,
  onRegister,
}: {
  name: string;
  hideHeader?: boolean;
  // Custom back (resolve tab → clear to search). Omit to use the native stack back
  // (a pushed screen, e.g. from Recents).
  onBack?: () => void;
  onRegister: () => void;
}) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const hide = hideHeader ? 0 : 1;
  const nativeBack = !onBack;
  const suffix = useMemo(() => (name.split("@")[1] ?? "").toLowerCase(), [name]);

  // undefined = still checking; null = suffix we don't register; Namespace = offered.
  const [offered, setOffered] = useState<Namespace | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    fetchNamespaces()
      .then((ns) => on && setOffered(ns.find((n) => n.tld.toLowerCase() === suffix) ?? null))
      .catch(() => on && setOffered(null));
    return () => {
      on = false;
    };
  }, [suffix]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={
          nativeBack
            ? {
                headerShown: true,
                headerTransparent: true,
                headerTitle: "",
                headerShadowVisible: false,
                headerStyle: { backgroundColor: "transparent" },
                headerTintColor: colors.text,
              }
            : { headerShown: false }
        }
      />
      <ScrollView
        contentContainerStyle={{
          alignItems: "center",
          // Avatar centre = ResolveStage profileCY (insets.top + {iOS 64 / Android 94}
          // + LOWER 28), minus the 38 half-avatar, so the loader lands exactly here.
          paddingTop: insets.top + (Platform.OS === "android" ? 56 : 26) + 28,
          paddingHorizontal: 32,
          paddingBottom: 24,
        }}
      >
        {/* Only the avatar is hidden while the loader's identical seal lands here;
            the name reveals in place (matching web), not riding down with it. */}
        <View style={{ opacity: hide }}>
          <Avatar handle={name} size={76} />
        </View>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>

        {offered === undefined ? null : offered ? (
          <>
            <Text style={[styles.offerTitle, { color: colors.text }]}>Not registered yet</Text>
            <Text style={[styles.offerBody, { color: colors.textSecondary }]}>
              <Text style={{ fontWeight: "700", color: colors.text }}>{name}</Text> is available to
              register.
            </Text>
            <Text style={[styles.price, { color: colors.textSecondary }]}>
              {priceLine(offered.price)}
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.offerTitle, { color: colors.text }]}>Not found</Text>
            <Text style={[styles.offerBody, { color: colors.textSecondary }]}>
              No one has registered <Text style={{ fontWeight: "700", color: colors.text }}>{name}</Text>.
            </Text>
          </>
        )}
      </ScrollView>

      {offered ? (
        <ActionFooter primary={{ label: "Register this keyname", onPress: onRegister }} />
      ) : null}

      {!nativeBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={10}
          style={({ pressed }) => [styles.backBtn, { top: insets.top + 6, opacity: pressed ? 0.6 : 1 }]}
        >
          <BlurView intensity={40} tint={scheme === "dark" ? "dark" : "light"} style={styles.backBlur}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M15 18l-6-6 6-6" fill="none" stroke={colors.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </BlurView>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  name: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: 0,
    textAlign: "center",
  },
  offerTitle: {
    marginTop: 40,
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  offerBody: {
    marginTop: 10,
    fontSize: 15.5,
    lineHeight: 22,
    textAlign: "center",
    maxWidth: 320,
  },
  price: {
    marginTop: 16,
    fontSize: 13.5,
    textAlign: "center",
  },
  backBtn: { position: "absolute", left: 14, width: 38, height: 38, borderRadius: 19, overflow: "hidden" },
  backBlur: { flex: 1, alignItems: "center", justifyContent: "center" },
});
