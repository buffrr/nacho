import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Alert,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { KeynameMorphAvatar } from "@/ui/KeynameMorphAvatar";
import { SampleProfileCard } from "@/ui/SampleProfileCard";
import { useStore } from "@/Store";
import {
  PASSKEYS_ENABLED,
  createSeedPasskey,
  getSeedFromPasskey,
  isPasskeySupported,
} from "@/passkey";
import { searchHandles } from "@/api";
import { kvSet, kvRemove } from "@/db";
import { Colors, useTheme, CONTENT_MAX_WIDTH } from "@/theme";

// The nacho wordmark, monochrome — ink in light, white in dark (currentColor),
// with the inner "cho" cutout painted the screen colour. Matches the redesigned
// web/app look (no orange triangle).
const markXml = (ink: string, bg: string) => `<svg width="64" height="37" viewBox="0 0 245 140" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M36.239 21.244 C31.0838 9.82436 41.3339 -2.52292 53.5024 0.448335 L179.208 31.1425 C190.465 33.8911 194.511 47.8102 186.482 56.1681 L110.391 135.379 C110.391 135.379 90.2317 140.848 85.8535 131.149 Z" fill="${ink}"/>
<path d="M5.9383 50.729C7.25191 50.729 8.56535 51.0452 10.2993 52.6219L31.8453 71.9672V51.3083H41.7776V80.4304C41.7774 85.1086 38.9388 87.0528 35.7859 87.0528C34.4198 87.0528 33.1062 86.738 31.4249 85.1613L9.87892 65.816V86.4748H0V57.3007C0 52.6222 2.83786 50.729 5.9383 50.729Z" fill="${ink}"/>
<path d="M135.944 60.455H119.653C113.768 60.4552 109.354 63.9764 109.354 69.0224C109.354 74.0162 113.715 77.4334 119.653 77.4336H142.933L135.944 86.4748H119.653C107.462 86.4746 98.4756 78.7477 98.4756 68.5499C98.4756 58.2468 107.462 51.3085 119.653 51.3083H142.933L135.944 60.455Z" fill="${ink}"/>
<path d="M157.64 63.7656H178.555V51.3083H189.38V86.4748H178.555V72.9123H157.64V86.4748H146.709V51.3083H157.64V63.7656Z" fill="${ink}"/>
<path fill-rule="evenodd" clip-rule="evenodd" d="M219.304 87.0528C202.173 87.0527 193.608 81.4284 193.608 68.8649C193.608 56.3016 202.173 50.7291 219.304 50.729C236.435 50.7291 245 56.3016 245 68.8649C245 81.4284 236.435 87.0527 219.304 87.0528ZM204.433 68.8649C204.433 61.2956 208.374 59.8757 219.304 59.8757C230.234 59.8757 234.175 61.2956 234.175 68.8649C234.175 76.4345 230.234 77.9061 219.304 77.9061C208.374 77.9061 204.433 76.4345 204.433 68.8649Z" fill="${ink}"/>
<path fill-rule="evenodd" clip-rule="evenodd" d="M48.7224 77.8447L65.1481 54.6723C66.589 52.6647 68.6812 50.7314 71.9792 50.7314C75.2771 50.7314 77.3693 52.6647 78.8102 54.6723L95.2359 77.8447C97.8025 81.4653 95.2145 86.4748 90.7775 86.4748H53.1809C48.7438 86.4748 46.1558 81.4653 48.7224 77.8447ZM61.8707 77.4336L71.9792 63.1355L82.0876 77.4336H61.8707Z" fill="${ink}"/>
<path d="M135.577 60.7236H119.286C113.401 60.7238 108.987 64.245 108.987 69.291C108.987 74.2847 113.348 77.702 119.286 77.7021H142.565L135.577 86.7432H119.286C107.094 86.743 98.1079 79.0163 98.1079 68.8184C98.1079 58.5153 107.094 51.5773 119.286 51.5771H142.565L135.577 60.7236ZM157.272 64.0342H178.187V51.5771H189.012V52.1758C188.329 53.6892 187.369 55.1307 186.115 56.4365L170.03 73.1807H157.272V86.4609L157.001 86.7432H146.341V51.5771H157.272V64.0342ZM71.6118 51C74.9095 51.0001 77.002 52.9329 78.4429 54.9404L94.8687 78.1133C97.435 81.7339 94.8466 86.7432 90.4097 86.7432H65.3188L56.3374 66.8506L64.7808 54.9404C66.2216 52.933 68.3141 51 71.6118 51ZM61.5034 77.7021H81.7202L71.6118 63.4043L61.5034 77.7021Z" fill="${bg}"/>
</svg>`;

type Avail = "idle" | "checking" | "available" | "taken";

// `preview` renders the exact screens for design review (from Settings) without
// side effects — the primary button just dismisses instead of creating a
// keystore, so it's safe to open while already configured.
export default function Home({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { setupKeystore, recordPasskey, lastAccountLabel } = useStore();
  const passkeysReady = PASSKEYS_ENABLED && isPasskeySupported();
  const [busy, setBusy] = useState<null | "signin" | "create">(null);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Screen 1: the "imagine your keyname" field — a live avatar morphs to the
  // typed name, and we check availability as they type.
  const [name, setName] = useState("");
  const [avail, setAvail] = useState<Avail>("idle");
  const nameRef = useRef<TextInput>(null);
  const avatarName = (name || "yourname") + "@bitcoin";

  // Debounced availability check against the operator search. Errors / unknown
  // statuses read as "idle" (we only ever assert a definitive Available/Taken).
  useEffect(() => {
    const q = name.trim().toLowerCase();
    if (!q) {
      setAvail("idle");
      void kvRemove("firstKeyname");
      return;
    }
    setAvail("checking");
    // Carry the typed name into the empty handles state (prefills shop search).
    void kvSet("firstKeyname", name.trim());
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const matches = await searchHandles(q);
        if (cancelled) return;
        const m = matches.find((x) => x.handle.toLowerCase() === `${q}@bitcoin`);
        if (!m) return setAvail("idle");
        setAvail(m.status === "available" ? "available" : m.status === "invalid" || m.status === "unknown" ? "idle" : "taken");
      } catch {
        if (!cancelled) setAvail("idle");
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [name]);

  // Flow B — sign in to an EXISTING account by selecting its passkey (get()).
  // Cancel/fail returns here with a message and creates nothing (invariant 2).
  const signIn = useCallback(async () => {
    if (busy) return;
    setAuthMsg(null);
    setBusy("signin");
    try {
      const pk = await getSeedFromPasskey();
      if (!pk) {
        setBusy(null); // cancelled — stay on the entry screen
        return;
      }
      // Flow C marker: lets the keynames list tell "signed in to an empty/wrong
      // passkey" apart from a fresh create, and offer "Try another passkey".
      await kvSet("arrivedBySignIn", "1");
      await setupKeystore(pk.xprv, {}, pk.mnemonic);
      await recordPasskey(pk.credentialId, pk.label);
    } catch {
      setBusy(null);
      setAuthMsg("Couldn't sign in. Try again, or use your recovery phrase.");
    }
  }, [busy, recordPasskey, setupKeystore]);

  // Flow A — make a NEW account. create() is only ever reached from the two
  // create buttons (invariant 2); a fresh random user.id means it never
  // overwrites an existing passkey. Seed fallback only where passkeys are off.
  const doCreate = useCallback(async () => {
    setAuthMsg(null);
    setBusy("create");
    await new Promise((r) => setTimeout(r, 5));
    try {
      const pk = await createSeedPasskey();
      if (!pk) {
        setBusy(null); // cancelled — stay here; never silently create a seed
        return;
      }
      await kvRemove("arrivedBySignIn");
      await setupKeystore(pk.xprv, {}, pk.mnemonic);
      await recordPasskey(pk.credentialId, pk.label);
    } catch {
      setBusy(null);
      setAuthMsg("Couldn’t create a passkey. Try again, or use a recovery phrase.");
    }
  }, [recordPasskey, setupKeystore]);

  // "Create a new account" tap: if this device already has an account, warn
  // first (in-app, no passkey sheet yet) so a returning user doesn't make a
  // second, empty one by accident.
  const onCreate = useCallback(() => {
    if (busy) return;
    // No passkeys on this device → create with a recovery phrase (shown to save).
    if (!passkeysReady) {
      router.push("/(onboarding)/create-seed");
      return;
    }
    if (lastAccountLabel) {
      Alert.alert(
        "You already have an account on this device",
        `${lastAccountLabel}\n\nA new account will not contain your existing keynames.`,
        [
          { text: "Sign in instead", onPress: () => void signIn() },
          { text: "Create another account", onPress: () => void doCreate() },
          { text: "Cancel", style: "cancel" },
        ],
      );
    } else {
      void doCreate();
    }
  }, [busy, passkeysReady, lastAccountLabel, signIn, doCreate, router]);

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [pagerH, setPagerH] = useState(0);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  const goToProfile = () => scrollRef.current?.scrollTo({ x: width, animated: true });

  const dots = (active: 0 | 1) => (
    <View style={styles.dots}>
      <View style={[styles.dot, active === 0 && styles.dotOn]} />
      <View style={[styles.dot, active === 1 && styles.dotOn]} />
    </View>
  );

  const pageStyle = [styles.page, { width, height: pagerH || undefined }];
  const pad = { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 10 };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        onLayout={(e) => setPagerH(e.nativeEvent.layout.height)}
        style={styles.pager}
      >
        {/* ── Screen 1: One name. Really you. ──────────────────────────────── */}
        <View style={[pageStyle, pad]}>
          <View style={styles.pageInner}>
            <View style={styles.markWrap}>
              <SvgXml xml={markXml(colors.text, colors.background)} width={64} height={37} />
            </View>

            <View style={styles.avatarWrap}>
              <KeynameMorphAvatar name={avatarName} size={176} />
            </View>

            {/* The editable keyname — a sizer Text sets the width, the input
                overlays it, and "@bitcoin" trails in muted ink. */}
            <Pressable style={styles.nameRow} onPress={() => nameRef.current?.focus()}>
              <View>
                <Text style={[styles.nameBig, styles.nameSizer]}>{name || "yourname"}</Text>
                <TextInput
                  ref={nameRef}
                  value={name}
                  onChangeText={(v) =>
                    setName(v.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 18))
                  }
                  placeholder="yourname"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  style={[styles.nameBig, styles.nameInput]}
                />
              </View>
              <Text style={[styles.nameBig, styles.nameTail]}>@bitcoin</Text>
            </Pressable>

            <View style={styles.availRow}>
              {avail === "available" ? (
                <Text style={styles.availOk}>✓ Available</Text>
              ) : avail === "taken" ? (
                <Text style={styles.availTaken}>Taken. Try another name.</Text>
              ) : null}
            </View>

            <Text style={styles.headline}>One name. Really you.</Text>
            <Text style={styles.lede}>
              A keyname is your permanent address online. Platforms come and go; people can always find the real you.
            </Text>

            <View style={styles.footer}>
              <Pressable
                style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
                onPress={goToProfile}
              >
                <Text style={styles.primaryText}>Continue</Text>
              </Pressable>
              <View style={{ height: 44 }} />
              {dots(0)}
            </View>
          </View>
        </View>

        {/* ── Screen 2: Look up anyone. ────────────────────────────────────── */}
        <View style={[pageStyle, pad]}>
          <View style={styles.pageInner}>
            <View style={styles.cardWrap}>
              <SampleProfileCard />
            </View>

            <Text style={[styles.headline, { marginTop: 28 }]}>Look up anyone.</Text>
            <Text style={styles.lede}>
              See which accounts are really theirs. Your phone checks each proof itself.
            </Text>

            <View style={styles.footer}>
              {passkeysReady ? (
                <Pressable
                  style={({ pressed }) => [styles.primary, pressed && styles.pressed, busy && styles.primaryOff]}
                  onPress={preview ? () => router.back() : signIn}
                  disabled={!!busy}
                >
                  <Text style={styles.primaryText}>
                    {busy === "signin" ? "Signing in…" : "Sign in with a passkey"}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                style={({ pressed }) => [
                  passkeysReady ? styles.secondary : styles.primary,
                  pressed && styles.pressed,
                  busy && styles.primaryOff,
                ]}
                onPress={preview ? () => router.back() : onCreate}
                disabled={!!busy}
              >
                <Text style={passkeysReady ? styles.secondaryText : styles.primaryText}>
                  {busy === "create" ? "Creating…" : "Create a new account"}
                </Text>
              </Pressable>
              <Pressable
                style={styles.textBtn}
                onPress={
                  preview
                    ? () => router.back()
                    : () => router.push("/(onboarding)/enter-mnemonic?restore=1")
                }
              >
                <Text style={styles.textBtnLabel}>Use a recovery phrase</Text>
              </Pressable>
              {authMsg ? <Text style={styles.authMsg}>{authMsg}</Text> : null}
              {dots(1)}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    pager: { flex: 1 },
    page: { flexDirection: "column" },
    pageInner: {
      flex: 1,
      width: "100%",
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: "center",
      paddingHorizontal: 24,
      alignItems: "center",
    },
    markWrap: { paddingTop: 8 },
    avatarWrap: { marginTop: 44, alignItems: "center" },
    nameRow: {
      marginTop: 20,
      height: 56,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
    },
    nameBig: {
      fontSize: 30,
      lineHeight: 36,
      fontWeight: "700",
      letterSpacing: -0.9,
      color: c.text,
    },
    nameSizer: { opacity: 0, paddingRight: 2 },
    nameInput: {
      position: "absolute",
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      padding: 0,
      textAlign: "center",
    },
    nameTail: { color: c.textMuted },
    availRow: { height: 22, justifyContent: "center", alignItems: "center" },
    availOk: { fontSize: 15, fontWeight: "600", color: c.statusGreenFg },
    availTaken: { fontSize: 15, fontWeight: "500", color: c.textMuted },
    headline: {
      marginTop: 22,
      textAlign: "center",
      fontSize: 28,
      lineHeight: 34,
      fontWeight: "700",
      letterSpacing: -0.7,
      color: c.text,
    },
    lede: {
      marginTop: 8,
      textAlign: "center",
      fontSize: 17,
      lineHeight: 24,
      color: c.textMuted,
    },
    cardWrap: { width: "100%", paddingTop: 12 },
    footer: { marginTop: "auto", width: "100%", alignItems: "center", gap: 8 },
    primary: {
      width: "100%",
      height: 50,
      borderRadius: 999,
      backgroundColor: c.text,
      alignItems: "center",
      justifyContent: "center",
    },
    primaryOff: { opacity: 0.5 },
    pressed: { opacity: 0.85 },
    primaryText: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2, color: c.background },
    secondary: {
      width: "100%",
      height: 50,
      borderRadius: 999,
      borderWidth: 1.5,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryText: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2, color: c.text },
    authMsg: { fontSize: 13, color: c.textMuted, textAlign: "center", paddingHorizontal: 12 },
    textBtn: { height: 44, justifyContent: "center", alignItems: "center" },
    textBtnLabel: { fontSize: 15, fontWeight: "500", color: c.textMuted },
    dots: { flexDirection: "row", gap: 8, justifyContent: "center", paddingVertical: 8 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.textMuted, opacity: 0.4 },
    dotOn: { backgroundColor: c.text, opacity: 1 },
  });
