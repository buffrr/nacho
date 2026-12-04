import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";

export async function save(
  fileName: string,
  data: unknown,
  // iOS Uniform Type Identifier — set for a custom document type (e.g. the
  // nacho keystore .nacho) so the share sheet / AirDrop offers "Open with nacho".
  uti?: string,
): Promise<void> {
  const content = JSON.stringify(data, null, 2);
  if (Platform.OS === "web") {
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    const file = new File(Paths.cache, fileName);
    if (file.exists) {
      await file.delete();
    }
    // @ts-ignore - workaround for expo-file-system bug where options param is required but breaks functionality
    await file.write(content);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        dialogTitle: "Send file",
        ...(uti ? { UTI: uti } : {}),
      });
    }
  }
}

export async function saveBinary(
  fileName: string,
  bytes: Uint8Array,
  mimeType = "application/octet-stream",
): Promise<void> {
  if (Platform.OS === "web") {
    const blob = new Blob([bytes as unknown as BlobPart], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    const file = new File(Paths.cache, fileName);
    if (file.exists) {
      file.delete();
    }
    file.write(bytes);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType,
        dialogTitle: "Send file",
      });
    }
  }
}

// Pick any file and return its raw bytes — used to restore a `.sqlite` backup.
export async function openBinary(): Promise<{
  bytes: Uint8Array;
  filename: string;
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "*/*",
    multiple: false,
  });

  if (result.canceled) {
    const error = new Error("File selection canceled");
    error.name = "UserCancel";
    throw error;
  }

  const file = result.assets[0];
  if (!file.uri) {
    throw new Error("No file URI available");
  }

  const response = await fetch(file.uri);
  const buffer = await response.arrayBuffer();
  return { bytes: new Uint8Array(buffer), filename: file.name ?? "backup" };
}

// Pick a nacho keystore file (.nacho or .json — both are JSON inside) and return
// the parsed data. Uses a permissive picker + content validation because Android
// can't filter by a custom extension reliably.
export async function openKeystore(): Promise<{ data: unknown; filename: string }> {
  const result = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: false });
  if (result.canceled) {
    const error = new Error("File selection canceled");
    error.name = "UserCancel";
    throw error;
  }
  const file = result.assets[0];
  if (!file.uri) throw new Error("No file URI available");
  const text = await (await fetch(file.uri)).text();
  try {
    return { data: JSON.parse(text), filename: file.name ?? "keystore" };
  } catch {
    throw new Error("That file isn’t a valid nacho keystore.");
  }
}

export async function open(): Promise<{ data: unknown; filename: string }> {
  const result = await DocumentPicker.getDocumentAsync({
    type: "application/json",
    multiple: false,
  });

  if (result.canceled) {
    const error = new Error("File selection canceled");
    error.name = "UserCancel";
    throw error;
  }

  const file = result.assets[0];

  if (!file.name?.toLowerCase().endsWith(".json")) {
    throw new Error("Please select a JSON file");
  }

  if (!file.uri) {
    throw new Error("No file URI available");
  }

  const response = await fetch(file.uri);
  const fileContent = await response.text();

  try {
    const data = JSON.parse(fileContent);
    return { data, filename: file.name };
  } catch (error) {
    throw new Error("Invalid JSON format in file");
  }
}
