import React, { useState, useEffect, useMemo } from "react";
import { View, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter, useIsFocused } from "expo-router";
import { openBinary } from "@/file";
import { saveCert } from "@/certStore";
import { Colors, useTheme } from "@/theme";
import { Layout } from "@/ui/Layout";
import { ScreenSubtitle } from "@/ui/ScreenSubtitle";
import { Button } from "@/ui/Button";
import { Message } from "@/ui/Message";
import { QrScanner } from "@/ui/QrScanner";

// Import a handle's certificate — the binary `.spacecert` chain, the same file
// the app exports and the certrelay serves. Two ways in: upload the file, or
// scan a QR that links to it. Stored via saveCert (the publish/export store), so
// a handle whose cert didn't arrive on its own can still publish.

type ImportError =
  | "downloadFailed"
  | "fileLoadFailed"
  | "invalidCert"
  | null;

export default function ImportCertificate() {
  const router = useRouter();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const isFocused = useIsFocused();
  const [error, setError] = useState<ImportError>(null);
  const [busy, setBusy] = useState(false);
  const [scanNonce, setScanNonce] = useState(0);

  useEffect(() => {
    if (!error) return;
    const timeoutId = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(timeoutId);
  }, [error]);

  const getMessage = (error: ImportError): string => {
    switch (error) {
      case "downloadFailed":
        return "Failed to download the certificate from that link";
      case "fileLoadFailed":
        return "Failed to load file";
      case "invalidCert":
        return "That file doesn’t look like a certificate";
      default:
        return "";
    }
  };

  // Store the raw .spacecert bytes for this handle. Minimal validation (non-empty,
  // sane size); a wrong or corrupt cert simply fails when publishing/resolving.
  const applyCertBytes = (bytes: Uint8Array): boolean => {
    if (!bytes || bytes.length === 0 || bytes.length > 2_000_000) {
      setError("invalidCert");
      return false;
    }
    saveCert(handle, bytes).then(() => {
      // Re-root onto the Handles tab so Back returns to the list, not this form.
      if (router.canDismiss()) router.dismissAll();
      router.navigate("/(main)/(tabs)/handles");
      router.push({ pathname: "/(main)/(tabs)/handles/show-handle", params: { handle } });
    });
    return true;
  };

  const onScan = (data: string) => {
    if (busy) return;
    setBusy(true);
    const done = () => {
      setBusy(false);
      setScanNonce((n) => n + 1); // re-arm the scanner for another attempt
    };
    const p =
      data.startsWith("http://") || data.startsWith("https://")
        ? downloadAndApply(data)
        : Promise.resolve(setError("downloadFailed"));
    Promise.resolve(p).finally(done);
  };

  const downloadAndApply = async (url: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      applyCertBytes(new Uint8Array(buffer));
    } catch {
      setError("downloadFailed");
    }
  };

  const handleFileImport = async () => {
    try {
      const { bytes } = await openBinary();
      applyCertBytes(bytes);
    } catch (error) {
      if (error instanceof Error && error.name === "UserCancel") return;
      setError("fileLoadFailed");
    }
  };

  return (
    <Layout
      underHeader
      footer={
        <Button
          text="Upload certificate file"
          onPress={handleFileImport}
          type="main"
        />
      }
    >
      <ScreenSubtitle>
        {`Scan a QR code or upload the .spacecert file for ${handle}.`}
      </ScreenSubtitle>

      <View style={styles.frame}>
        <View style={styles.camera}>
          <QrScanner
            key={scanNonce}
            active={isFocused && !busy}
            onScan={onScan}
            onError={() => setError("downloadFailed")}
          />
        </View>
        <View style={[styles.corner, styles.tl]} />
        <View style={[styles.corner, styles.tr]} />
        <View style={[styles.corner, styles.bl]} />
        <View style={[styles.corner, styles.br]} />
      </View>

      {error && <Message message={getMessage(error)} type="error" />}
    </Layout>
  );
}

const BRACKET = 34;
const THICK = 4;

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    frame: {
      alignSelf: "center",
      width: 295,
      height: 295,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
    },
    camera: {
      ...StyleSheet.absoluteFill,
      borderRadius: 24,
      overflow: "hidden",
      backgroundColor: c.tileNeutral,
    },
    corner: {
      position: "absolute",
      width: BRACKET,
      height: BRACKET,
      borderColor: c.accent,
    },
    tl: { top: 16, left: 16, borderTopWidth: THICK, borderLeftWidth: THICK, borderTopLeftRadius: 14 },
    tr: { top: 16, right: 16, borderTopWidth: THICK, borderRightWidth: THICK, borderTopRightRadius: 14 },
    bl: { bottom: 16, left: 16, borderBottomWidth: THICK, borderLeftWidth: THICK, borderBottomLeftRadius: 14 },
    br: { bottom: 16, right: 16, borderBottomWidth: THICK, borderRightWidth: THICK, borderBottomRightRadius: 14 },
  });
