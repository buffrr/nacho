import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeynameMorphAvatar } from "@/ui/KeynameMorphAvatar";
import { searchHandles } from "@/api";
import { Colors, useTheme, CONTENT_MAX_WIDTH } from "@/theme";

type Avail = "idle" | "checking" | "available" | "taken";

// The Handles empty state: not a dead end but the "claim your first keyname"
// moment. A live morph avatar + an editable keyname field; typing + Enter (or
// the Shop button) jumps straight to shop search results for that name. Prefills
// with whatever the user typed on the landing/onboarding screen. A subtle Log
// out sits underneath (replaces the old "try another passkey" — logging out lets
// a wrong-passkey sign-in pick a different one).
export function EmptyKeynames({ prefill = "" }: { prefill?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [name, setName] = useState(prefill);
  const [avail, setAvail] = useState<Avail>(prefill ? "checking" : "idle");
  const inputRef = useRef<TextInput>(null);
  // Allow any namespace: "alice" → alice@bitcoin (the default), but "alice@orbee"
  // is kept as typed.
  const trimmed = name.trim();
  const handle = trimmed ? (trimmed.includes("@") ? trimmed : trimmed + "@bitcoin") : "";
  const local = (trimmed.split("@")[0] || "").trim();
  const avatarName = handle || "yourname@bitcoin";

  useEffect(() => {
    if (!local) {
      setAvail("idle");
      return;
    }
    setAvail("checking");
    const target = handle.toLowerCase();
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const matches = await searchHandles(local.toLowerCase());
        if (cancelled) return;
        const m = matches.find((x) => x.handle.toLowerCase() === target);
        if (!m) return setAvail("idle");
        setAvail(
          m.status === "available"
            ? "available"
            : m.status === "invalid" || m.status === "unknown"
              ? "idle"
              : "taken",
        );
      } catch {
        if (!cancelled) setAvail("idle");
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [name]);

  const goShop = () => {
    router.push({ pathname: "/(main)/(tabs)/handles/shop", params: trimmed ? { prefill: trimmed } : {} });
  };

  return (
    <View style={[styles.wrap, { paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.content}>
        <KeynameMorphAvatar name={avatarName} size={132} />

        <Pressable style={styles.nameRow} onPress={() => inputRef.current?.focus()}>
          <View>
            <Text style={[styles.nameBig, styles.sizer]}>{name || "yourname"}</Text>
            <TextInput
              ref={inputRef}
              value={name}
              onChangeText={(v) => setName(v.toLowerCase().replace(/[^a-z0-9_.@-]/g, "").slice(0, 40))}
              onSubmitEditing={goShop}
              returnKeyType="search"
              placeholder="yourname"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={[styles.nameBig, styles.input]}
            />
          </View>
          {!trimmed.includes("@") ? (
            <Text style={[styles.nameBig, styles.tail]}>@bitcoin</Text>
          ) : null}
        </Pressable>

        <View style={styles.availRow}>
          {avail === "available" ? (
            <Text style={styles.availOk}>✓ Available</Text>
          ) : avail === "taken" ? (
            <Text style={styles.availTaken}>Taken. Try another.</Text>
          ) : (
            <Text style={styles.sub}>Claim your first keyname to get started.</Text>
          )}
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
        onPress={goShop}
      >
        <Text style={styles.ctaText}>Shop keynames</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { flex: 1, paddingHorizontal: 24 },
    content: {
      flex: 1,
      width: "100%",
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: "center",
      alignItems: "center",
      justifyContent: "center",
    },
    nameRow: { marginTop: 24, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center" },
    nameBig: { fontSize: 26, lineHeight: 32, fontWeight: "700", letterSpacing: -0.7, color: c.text },
    sizer: { opacity: 0, paddingRight: 2 },
    input: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, padding: 0, textAlign: "center" },
    tail: { color: c.textMuted },
    availRow: { height: 22, marginTop: 8, justifyContent: "center", alignItems: "center" },
    availOk: { fontSize: 15, fontWeight: "600", color: c.statusGreenFg },
    availTaken: { fontSize: 15, fontWeight: "500", color: c.textMuted },
    sub: { fontSize: 15, color: c.textMuted, textAlign: "center" },
    cta: {
      width: "100%",
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: "center",
      height: 50,
      borderRadius: 999,
      backgroundColor: c.text,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { opacity: 0.85 },
    ctaText: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2, color: c.background },
  });
