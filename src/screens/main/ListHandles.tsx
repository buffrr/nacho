import React, { useState, useCallback, useRef } from "react";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import {
  Host,
  Row,
  RNHostView,
} from "@expo/ui";
import { Text as UIText } from "@/ui/text";
import { ListItem } from "@/ui/listItem";
import { Icon } from "@/ui/icon";
import { listRowBackground, listRowSeparator } from "@/ui/rowModifiers";
import { PlainList } from "@/ui/PlainList";
import { HandleData, useStore } from "@/Store";
import { useTheme } from "@/theme";
import { scriptForHandle } from "@/keys";
import { handleTileInfo, TileInfo } from "@/handleTile";
import { recordsCounts, kvGet, kvSet } from "@/db";
import { refreshSemiTrust, resolveHandle } from "@/fabric";
import { getSeedFromPasskey } from "@/passkey";
import { Avatar } from "@/ui/Avatar";
import { NativeEmpty } from "@/ui/nativeEmpty";
import type { SFSymbol } from "sf-symbols-typescript";

// The FlatList is the screen's PRIMARY scroll view (no Layout wrapper) with
// contentInsetAdjustmentBehavior="automatic", so the native large title
// (handles/_layout) can track scroll offset — left-aligned at rest, collapsing
// into the centred nav-bar title as the list scrolls (Messages/Settings style).
export default function ListHandles() {
  const router = useRouter();
  const {
    handles,
    xpub,
    setHandleResolution,
    seedBackedUp,
    backupStale,
    syncHandles,
    setupKeystore,
    recordPasskey,
    wipeEverything,
  } = useStore();
  const lastSync = useRef(0);
  const { colors, scheme } = useTheme();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

  // Flow C: a sign-in (vs a create) that lands on an account with no keynames
  // usually means the user picked the wrong passkey — offer to try another.
  const [bySignIn, setBySignIn] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void kvGet("arrivedBySignIn").then((v) => active && setBySignIn(v === "1"));
      return () => {
        active = false;
      };
    }, []),
  );
  const tryAnotherPasskey = useCallback(async () => {
    await wipeEverything(); // clears the empty session; keeps the account label
    try {
      const pk = await getSeedFromPasskey();
      if (!pk) return; // cancelled → left at onboarding
      await kvSet("arrivedBySignIn", "1");
      await setupKeystore(pk.xprv, {}, pk.mnemonic);
      await recordPasskey(pk.credentialId, pk.label);
    } catch {
      /* cancelled / failed → stays at onboarding */
    }
  }, [wipeEverything, setupKeystore, recordPasskey]);

  const q = query.trim().toLowerCase();
  const allHandles = Object.entries(handles || {});
  const handlesList = q
    ? allHandles.filter(([name]) => name.toLowerCase().includes(q))
    : allHandles;

  // Nudge to back up once the user owns a handle they can actually control (has a
  // certificate) — not before, to keep onboarding frictionless. Shown while the
  // seed isn't saved OR the backup file is stale (a new cert-backed handle was
  // added, or a cert finalized, since the last export), so it recurs each time
  // there's something new to back up. Hidden while filtering.
  const needsBackup =
    !q &&
    allHandles.some(([, d]) => !!d.certRef) &&
    (!seedBackedUp || backupStale);

  // Pull-to-refresh: EXPLICITLY refresh the semi-trusted anchor (the only place we
  // re-fetch it — never automatically), then re-resolve each handle so the tiles'
  // status is current. User-initiated, so the extra network is fine.
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      // Pull in handles added on another device (web, etc.) before re-resolving.
      lastSync.current = Date.now();
      await syncHandles();
      await refreshSemiTrust();
      await Promise.all(
        Object.entries(handles || {}).map(async ([name, data]) => {
          try {
            const resolved = await resolveHandle(name);
            if (resolved) {
              await setHandleResolution(name, {
                found: true,
                sovereignty: resolved.zone.sovereignty ?? "unknown",
                scriptPubkey: resolved.zone.script_pubkey,
                updatedAt: Date.now(),
              });
            } else if (!data.resolution?.found) {
              // Don't downgrade a handle we've already seen resolve (propagation lag).
              await setHandleResolution(name, { found: false, updatedAt: Date.now() });
            }
          } catch {
            // skip this handle; others still refresh
          }
        }),
      );
      setCounts(await recordsCounts());
    } finally {
      setRefreshing(false);
    }
  }, [handles, setHandleResolution, syncHandles]);

  // Refresh the cached record counts each time the list gains focus (e.g. after
  // publishing records on a handle detail screen). Local DB only — no network.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      recordsCounts().then((c) => {
        if (active) setCounts(c);
      });
      // Throttled background sync on focus — picks up handles added elsewhere
      // (e.g. on the web) while the app was open on another tab.
      if (Date.now() - lastSync.current > 30000) {
        lastSync.current = Date.now();
        void syncHandles();
      }
      return () => {
        active = false;
      };
    }, [syncHandles]),
  );

  const infoFor = (name: string, handleData: HandleData): TileInfo => {
    // App Review demo handle (@example): local-only, no cert — show the record
    // count, never "Waiting for certificate". Can't match a real handle.
    if (/@example$/i.test(name)) {
      const n = counts[name] ?? 0;
      return {
        status: "none",
        subtitle: n > 0 ? `${n} record${n === 1 ? "" : "s"}` : "No records yet",
        attention: false,
      };
    }
    const ourScript = xpub ? scriptForHandle(xpub, handleData) : null;
    const resolution = handleData.resolution;
    const keyMismatch = !!(
      resolution?.found &&
      resolution.scriptPubkey &&
      ourScript &&
      resolution.scriptPubkey !== ourScript
    );
    return handleTileInfo({
      resolution,
      keyMismatch,
      hasCert: !!handleData.certRef,
      isImported: handleData.source === "imported",
      recordCount: counts[name] ?? 0,
    });
  };

  if (allHandles.length === 0) {
    const shop = {
      label: "Shop keynames",
      onPress: () => router.push("/(main)/(tabs)/handles/shop"),
    };
    return bySignIn ? (
      <NativeEmpty
        sf="questionmark.circle"
        title="No keynames on this account yet"
        message="Signed in with the wrong passkey?"
        primary={{ label: "Try another passkey", onPress: () => void tryAnotherPasskey() }}
        secondary={shop}
      />
    ) : (
      <NativeEmpty
        sf="at"
        title="No keynames yet"
        message="Purchase a keyname or add a new one."
        primary={shop}
      />
    );
  }

  // Native header search that filters the list (merges with the large title +
  // header items set in handles/_layout — same feel as Add record).
  const searchScreen = (
    <Stack.Screen
      options={{
        headerSearchBarOptions: {
          placeholder: "Search keynames",
          autoCapitalize: "none",
          hideWhenScrolling: true,
          textColor: colors.text,
          tintColor: colors.accent,
          // Android: without these the placeholder + search/clear icons default
          // to white → invisible on the light header. (iOS ignores them / uses
          // its own defaults.)
          hintTextColor: colors.textMuted,
          headerIconColor: colors.text,
          onChangeText: (e) => setQuery(e.nativeEvent.text),
        },
      }}
    />
  );

  if (handlesList.length === 0) {
    return (
      <>
        {searchScreen}
        <NativeEmpty
          sf="magnifyingglass"
          title="No matches"
          message={`No keyname matches “${query.trim()}”.`}
        />
      </>
    );
  }

  // Inline status glyph (SF Symbol) shown beside the subtitle.
  const glyphFor = (info: TileInfo): { sf: SFSymbol; color: string } | null => {
    switch (info.status) {
      case "sovereign":
        return { sf: "checkmark.seal.fill", color: colors.statusGreenFg };
      case "attention":
        return { sf: "exclamationmark.triangle.fill", color: colors.statusAmberFg };
      default:
        return null;
    }
  };

  // Paint each row the theme background so the list reads as a plain black list
  // (not SwiftUI's default grouped grey). List-level scrollContentBackground
  // isn't exposed on the universal List, but ListItem forwards row modifiers.
  // The first row also hides its TOP separator — a plain-style List draws a
  // hairline above the first cell, which reads as a stray divider under the header.
  const rowBg = [listRowBackground(colors.background)];
  // First row hides its top separator (unless the backup banner is that first
  // row); while filtering (no Shop row) the last handle hides its bottom separator
  // so the list doesn't trail off with a divider.
  const rowMods = (i: number) => {
    const m = [...rowBg];
    if (i === 0 && !needsBackup) m.push(listRowSeparator("hidden", "top"));
    if (q && i === handlesList.length - 1) m.push(listRowSeparator("hidden", "bottom"));
    return m;
  };

  return (
    <>
      {searchScreen}
      <Host style={{ flex: 1 }} colorScheme={scheme}>
      <PlainList onRefresh={onRefresh}>
        {needsBackup ? (
          <ListItem
            modifiers={[...rowBg, listRowSeparator("hidden", "top")]}
            leading={
              <Icon name="exclamationmark.shield.fill" size={26} color={colors.statusAmberFg} />
            }
            supportingText="Save your seed phrase and a backup file so you can't lose your keynames."
            trailing={<Icon name="chevron.forward" size={14} color={colors.chevron} />}
            onPress={() => router.push("/(main)/backup")}
          >
            <UIText textStyle={{ fontSize: 17, fontWeight: "600" }}>
              Back up your keystore
            </UIText>
          </ListItem>
        ) : null}
        {handlesList.map(([name, handleData], i) => {
          const info = infoFor(name, handleData);
          const glyph = glyphFor(info);
          return (
            <ListItem
              key={name}
              modifiers={rowMods(i)}
              leading={
                <RNHostView matchContents style={{ width: 50, height: 50 }}>
                  <Avatar handle={name} size={50} />
                </RNHostView>
              }
              supportingText={
                <Row alignment="center" spacing={5}>
                  {glyph ? <Icon name={glyph.sf} size={13} color={glyph.color} /> : null}
                  <UIText
                    textStyle={{
                      fontSize: 14,
                      color: info.attention ? colors.statusAmberFg : colors.textMuted,
                    }}
                  >
                    {info.subtitle}
                  </UIText>
                </Row>
              }
              trailing={<Icon name="chevron.forward" size={14} color={colors.chevron} />}
              onPress={() =>
                router.push({ pathname: "/(main)/(tabs)/handles/show-handle", params: { handle: name } })
              }
            >
              <UIText textStyle={{ fontSize: 17, fontWeight: "600" }}>{name}</UIText>
            </ListItem>
          );
        })}

        {/* Shop entry at the end of the list (hidden while filtering). Hide its
            bottom separator so the list doesn't trail off with a stray divider. */}
        {q ? null : (
          <ListItem
            modifiers={[...rowBg, listRowSeparator("hidden", "bottom")]}
            leading={<Icon name="bag" size={22} color={colors.textSecondary} />}
            onPress={() => router.push("/(main)/(tabs)/handles/shop")}
          >
            <UIText textStyle={{ color: colors.textSecondary }}>Shop keynames</UIText>
          </ListItem>
        )}
      </PlainList>
      </Host>
    </>
  );
}
