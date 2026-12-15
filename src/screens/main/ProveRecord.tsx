import React, { useEffect, useRef, useState } from "react";
import { Alert, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useNavigation, useRouter, Stack } from "expo-router";
import { Host, TextInput, Picker, useNativeState, type IconName } from "@expo/ui";
import { FieldGroup } from "@/ui/fieldGroup";
import { Text } from "@/ui/text";
import { ListItem } from "@/ui/listItem";
import { Icon } from "@/ui/icon";
import { useTheme, boundedHost } from "@/theme";
import { ActionFooter } from "@/ui/actionFooter";
import { RecordGlyph } from "@/ui/handleProfileNative";
import { lookupRecord } from "@/recordRegistry";
import { useRecordsDraft } from "@/RecordsDraft";
import {
  provePlatform,
  parseTweetUrl,
  fetchGithubId,
  fetchBlueskyDid,
  verifyProof,
  createTelegramChallenge,
  pollTelegramChallenge,
  type Captured,
} from "@/crossVerify";
import type { ProofResult } from "@/crossVerify/engine.types";

// Guided "prove you own this account" sheet. Enter the account, do the
// platform's back-link step, tap Check — which runs libveritas's account→handle
// verification (verifyProof). On success we attach the proof-augmented SIP-7
// value (`[account, <method>:<data>]`) to the records draft and pop back, so the
// published record is already provable. See src/crossVerify + [[nacho-crossverify]].
export default function ProveRecord() {
  const router = useRouter();
  const navigation = useNavigation();
  const { scheme, colors } = useTheme();
  const params = useLocalSearchParams<{
    handle: string;
    platform: string;
    account?: string;
    index?: string;
  }>();
  const handle = params.handle;
  const index =
    params.index !== undefined && params.index !== ""
      ? Number(params.index)
      : undefined;
  const platform = provePlatform(params.platform);
  const { setRecord } = useRecordsDraft();

  const accountRef = useRef<string>(params.account ?? "");
  const tweetRef = useRef<string>("");
  const accountInit = useNativeState(params.account ?? "");
  const tweetInit = useNativeState("");

  const [methodId, setMethodId] = useState<string>(
    platform?.methods[0]?.id ?? "",
  );
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ProofResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [tgWaiting, setTgWaiting] = useState(false);
  const cancelled = useRef(false);
  useEffect(() => () => {
    cancelled.current = true;
  }, []);

  if (!platform) {
    return (
      <Host style={boundedHost} colorScheme={scheme}>
        <FieldGroup>
          <FieldGroup.Section>
            <ListItem>
              <Text>This platform can’t be verified.</Text>
            </ListItem>
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    );
  }

  const { def } = lookupRecord("txt", platform.recordKey);
  const method =
    platform.methods.find((m) => m.id === methodId) ?? platform.methods[0];
  // Static context for rendering instruction/copy text (account rarely appears).
  const ctx = { handle, account: params.account ?? "" };
  const needsTweet = method.artifact === "tweetUrl";
  const isTelegram = method.artifact === "telegramNotary";

  const done = () => {
    const nav = navigation as unknown as { pop?: (n?: number) => void };
    // Launched 2 deep (handle → add-record|edit-record → prove-record), so pop
    // past the launcher back to the handle; avoids edit-record's Save clobbering
    // the proof value we just wrote.
    if (typeof nav.pop === "function") nav.pop(2);
    else router.back();
  };

  // Escape hatch: list the account without a proof (viewers just won't see a
  // verified seal). Requires an account; writes `[account]`.
  const saveUnverified = () => {
    const account = platform.normalizeAccount(accountRef.current);
    if (!account) {
      Alert.alert(
        "Enter an account",
        `Add your ${platform.label} ${platform.accountLabel.toLowerCase()} first.`,
      );
      return;
    }
    setRecord(handle, index ?? null, {
      type: "txt",
      key: platform.recordKey,
      value: [account],
    });
    done();
  };

  const copy = async () => {
    if (!method.copyText) return;
    await Clipboard.setStringAsync(method.copyText(ctx));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const open = async () => {
    if (!method.openUrl) return;
    const url = method.openUrl({ handle, account: accountRef.current.trim() });
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Couldn’t open", url);
    }
  };

  const check = async () => {
    const account = platform.normalizeAccount(accountRef.current);
    const captured: Captured = {};
    let effectiveAccount = account;

    if (platform.id === "x") {
      const parsed = parseTweetUrl(tweetRef.current);
      if (!parsed) {
        setResult({
          status: "failed",
          reason: "no_proof",
          message: "Paste a link to one of your tweets.",
        });
        return;
      }
      captured.tweetId = parsed.tweetId;
      captured.tweetAccount = parsed.account;
      if (!effectiveAccount) effectiveAccount = parsed.account;
    }

    if (!effectiveAccount) {
      setResult({
        status: "failed",
        reason: "no_proof",
        message: `Enter your ${platform.label} ${platform.accountLabel.toLowerCase()}.`,
      });
      return;
    }

    setChecking(true);
    setResult(null);
    try {
      // Pin a stable id where the platform supports it (survives renames).
      if (platform.id === "github") {
        captured.githubId = (await fetchGithubId(effectiveAccount)) ?? undefined;
      } else if (platform.id === "bluesky") {
        captured.blueskyDid =
          (await fetchBlueskyDid(effectiveAccount)) ?? undefined;
      }

      const res = await verifyProof(
        platform.id,
        effectiveAccount,
        handle,
        captured,
      );
      setResult(res);

      if (res.status === "verified") {
        setRecord(handle, index ?? null, {
          type: "txt",
          key: platform.recordKey,
          value: platform.buildValues(effectiveAccount, captured),
        });
      }
    } catch (e) {
      setResult({
        status: "unavailable",
        message: e instanceof Error ? e.message : "Verification failed.",
      });
    } finally {
      setChecking(false);
    }
  };

  // Telegram: start a bot challenge on the nacho server, open the Nacho bot, poll
  // until the owner confirms (the server signs), then verify the proof on-device
  // and attach it. The account is whatever the confirming Telegram account is.
  const verifyTelegram = async () => {
    setChecking(true);
    setTgWaiting(true);
    setResult(null);
    try {
      const ch = await createTelegramChallenge(handle);
      try {
        await Linking.openURL(ch.link);
      } catch {
        Alert.alert("Couldn’t open Telegram", ch.link);
      }
      const deadline = ch.expires_at * 1000;
      for (;;) {
        if (cancelled.current) return;
        if (Date.now() > deadline) {
          setResult({ status: "unavailable", message: "The verification link expired. Try again." });
          break;
        }
        await new Promise((r) => setTimeout(r, 2500));
        if (cancelled.current) return;
        const poll = await pollTelegramChallenge(ch.token);
        if (poll.status === "linked") {
          const att = poll.attestation;
          const captured: Captured = { notaryBlob: att.blob };
          accountRef.current = att.username;
          const res = await verifyProof("telegram", att.username, handle, captured);
          if (cancelled.current) return;
          setResult(res);
          if (res.status === "verified") {
            setRecord(handle, index ?? null, {
              type: "txt",
              key: platform.recordKey,
              value: platform.buildValues(att.username, captured),
            });
          }
          break;
        }
        if (poll.status === "declined") {
          setResult({ status: "failed", reason: "no_proof", message: "You cancelled the verification in Telegram." });
          break;
        }
        if (poll.status === "expired") {
          setResult({ status: "unavailable", message: "The verification link expired. Try again." });
          break;
        }
        // pending / opened → keep polling
      }
    } catch (e) {
      if (!cancelled.current) {
        setResult({ status: "unavailable", message: e instanceof Error ? e.message : "Couldn’t start Telegram verification." });
      }
    } finally {
      if (!cancelled.current) {
        setChecking(false);
        setTgWaiting(false);
      }
    }
  };

  const verified = result?.status === "verified";

  // Human message for a non-verified result.
  const resultLine = (): { icon: IconName; color: string; text: string } | null => {
    if (!result) return null;
    if (result.status === "verified") {
      const where = result.source.replace(/_/g, " ");
      return {
        icon: "checkmark.seal.fill",
        color: colors.statusGreenFg,
        text:
          result.via === "notary"
            ? "Verified by the Nacho notary."
            : `Linked — found in your ${where}.`,
      };
    }
    if (result.status === "unavailable") {
      return {
        icon: "exclamationmark.triangle.fill",
        color: colors.statusAmberFg,
        text: `Couldn’t check right now. ${result.message}`,
      };
    }
    // failed
    const msg =
      result.reason === "keyname_not_found"
        ? `We found that account but it doesn’t mention ${handle} yet. Did you save your changes?`
        : result.reason === "account_mismatch"
          ? `That proof points at ${result.found ?? "another account"}, not this one.`
          : result.reason === "not_found"
            ? "That account, post or file couldn’t be found."
            : result.message;
    return { icon: "xmark.octagon.fill", color: colors.danger, text: msg };
  };
  const line = resultLine();

  return (
    <>
      <Stack.Screen options={{ title: `Verify ${platform.label}` }} />
      <Host style={boundedHost} colorScheme={scheme}>
        <FieldGroup>
          {/* Header */}
          <FieldGroup.Section>
            <ListItem leading={<RecordGlyph def={def} size={28} color={def.color} />}>
              <Text>{`Prove you own this ${platform.label} account`}</Text>
            </ListItem>
          </FieldGroup.Section>

          {/* Account */}
          <FieldGroup.Section title={platform.accountLabel}>
            <ListItem>
              <TextInput
                value={accountInit}
                placeholder={platform.accountPlaceholder}
                onChangeText={(t) => (accountRef.current = t)}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </ListItem>
          </FieldGroup.Section>

          {/* Method picker (only when a platform offers more than one route) */}
          {platform.methods.length > 1 ? (
            <FieldGroup.Section title="How">
              <Picker
                selectedValue={methodId}
                onValueChange={(v) => {
                  setMethodId(v);
                  setResult(null);
                }}
              >
                {platform.methods.map((m) => (
                  <Picker.Item key={m.id} label={m.title} value={m.id} />
                ))}
              </Picker>
            </FieldGroup.Section>
          ) : null}

          {/* Steps */}
          <FieldGroup.Section title={method.title}>
            {method.steps(ctx).map((s, i) => (
              <ListItem
                key={i}
                leading={
                  <Text textStyle={{ color: colors.textMuted, fontWeight: "600" }}>
                    {`${i + 1}`}
                  </Text>
                }
              >
                <Text textStyle={{ color: colors.textSecondary }}>{s}</Text>
              </ListItem>
            ))}
            {method.copyText ? (
              // The exact text to copy, shown so it's visible and tappable — the
              // verification tweet / back-link must match exactly. Tap = copy.
              <ListItem
                trailing={
                  <Icon
                    name={copied ? "checkmark.circle.fill" : "doc.on.doc"}
                    size={20}
                    color={copied ? colors.statusGreenFg : colors.accent}
                  />
                }
                supportingText={
                  copied ? "Copied" : `Tap to ${(method.copyLabel ?? "copy").toLowerCase()}`
                }
                onPress={copy}
              >
                <Text textStyle={{ color: colors.text }}>
                  {method.copyText(ctx)}
                </Text>
              </ListItem>
            ) : null}
            {method.openUrl ? (
              <ListItem
                leading={<Icon name="arrow.up.right.square" size={20} color={colors.accent} />}
                trailing={<Icon name="chevron.forward" size={14} color={colors.chevron} />}
                onPress={open}
              >
                <Text textStyle={{ color: colors.accent }}>
                  {method.openLabel ?? "Open"}
                </Text>
              </ListItem>
            ) : null}
          </FieldGroup.Section>

          {/* Tweet link (X) */}
          {needsTweet ? (
            <FieldGroup.Section title="Tweet link">
              <ListItem>
                <TextInput
                  value={tweetInit}
                  placeholder="https://x.com/you/status/…"
                  onChangeText={(t) => (tweetRef.current = t)}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </ListItem>
            </FieldGroup.Section>
          ) : null}

          {/* Result */}
          {line ? (
            <FieldGroup.Section>
              <ListItem leading={<Icon name={line.icon} size={20} color={line.color} />}>
                <Text textStyle={{ color: colors.textSecondary }}>{line.text}</Text>
              </ListItem>
            </FieldGroup.Section>
          ) : null}
        </FieldGroup>
      </Host>

      <ActionFooter
        primary={
          verified
            ? { label: "Done", onPress: done }
            : isTelegram
              ? {
                  label: tgWaiting ? "Waiting for Telegram…" : "Open Nacho bot & verify",
                  onPress: verifyTelegram,
                  disabled: checking,
                }
              : {
                  label: checking ? "Checking…" : "Check",
                  onPress: check,
                  disabled: checking,
                }
        }
        secondary={
          verified
            ? undefined
            : { label: "Save without verifying", onPress: saveUnverified }
        }
      />
    </>
  );
}
