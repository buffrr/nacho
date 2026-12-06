import { useEffect, useRef } from "react";
import { Alert, Linking } from "react-native";
import { useStore } from "@/Store";

// Import a nacho keystore file opened from OUTSIDE the app — "Open with nacho",
// AirDrop, or tapping a `.nacho` in Files. iOS delivers a `file://` URL, Android
// a `content://` URI; both arrive through Linking.
//
// This ONLY acts on `file://` / `content://` URLs — never the `nacho://` scheme
// or `https` links, which belong to expo-router — reads the JSON, and imports it
// if it's a valid keystore. Anything else is ignored, so it never interferes
// with normal deep-link routing. All best-effort + guarded.
export function useKeystoreFileImport() {
  const { importKeystore, xpub } = useStore();
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    const handle = async (url: string | null) => {
      if (!url) return;
      const lower = url.toLowerCase();
      if (!lower.startsWith("file://") && !lower.startsWith("content://")) return;
      if (seen.current.has(url)) return;
      seen.current.add(url);

      // Need an existing keystore to merge into (certs + handles attach to the
      // current account). A fresh install should restore a seed first.
      if (xpub === null) return;

      let data: unknown;
      try {
        const res = await fetch(url);
        data = JSON.parse(await res.text());
      } catch {
        return; // not readable JSON — not ours
      }
      try {
        const { added } = await importKeystore(data);
        Alert.alert(
          "Keystore imported",
          added > 0
            ? `Added ${added} keyname${added === 1 ? "" : "s"} and their certificates.`
            : "Certificates imported; no new keynames.",
        );
      } catch {
        // Valid JSON but not a nacho keystore — ignore silently.
      }
    };

    Linking.getInitialURL()
      .then(handle)
      .catch(() => {});
    const sub = Linking.addEventListener("url", (e) => handle(e.url));
    return () => sub.remove();
  }, [importKeystore, xpub]);
}
