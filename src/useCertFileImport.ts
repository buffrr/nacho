import { useEffect, useRef } from "react";
import { Alert, Linking } from "react-native";
import { useStore } from "@/Store";
import { saveCert } from "@/certStore";

// Import a `.spacecert` opened from OUTSIDE the app — "Open with nacho", AirDrop,
// or tapping a `.spacecert` in Files. The app exports these named
// "<handle>.spacecert", so we recover the handle from the file name and store the
// bytes via saveCert (the publish/export store).
//
// Only acts on `file://` / `content://` URLs ending in `.spacecert` — never the
// `nacho://` scheme or `https` links (expo-router's), and the JSON `.nacho`
// keystore import (useKeystoreFileImport) ignores these since they aren't JSON.
// Best-effort + guarded. NOTE: an Android `content://` URI often doesn't expose
// the file name, so those opens fall through to the in-app Replace-certificate
// importer instead.
export function useCertFileImport() {
  const { handles, xpub } = useStore();
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    const onUrl = async (url: string | null) => {
      if (!url) return;
      const lower = url.toLowerCase();
      if (!lower.startsWith("file://") && !lower.startsWith("content://")) return;
      if (!lower.includes(".spacecert")) return;
      if (seen.current.has(url)) return;
      seen.current.add(url);

      // Need an account to attach the cert to.
      if (xpub === null || !handles) return;

      // The exported file is "<handle>.spacecert" — recover the handle and
      // confirm it's one this account owns before storing anything.
      const name = decodeURIComponent(url.split("/").pop() ?? "");
      const handle = name.replace(/\.spacecert$/i, "");
      if (!handle || !handles[handle]) return;

      try {
        const res = await fetch(url);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (!bytes.length) return;
        await saveCert(handle, bytes);
        Alert.alert("Certificate added", `Imported the certificate for ${handle}.`);
      } catch {
        // unreadable — ignore
      }
    };

    Linking.getInitialURL()
      .then(onUrl)
      .catch(() => {});
    const sub = Linking.addEventListener("url", (e) => onUrl(e.url));
    return () => sub.remove();
  }, [handles, xpub]);
}
