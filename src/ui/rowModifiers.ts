// Web / Android shim for the swift-ui row modifiers. The universal @expo/ui
// components ignore swift-ui modifiers off iOS, but importing
// `@expo/ui/swift-ui/modifiers` there pulls the native ExpoUI module and crashes
// the web bundle ("Cannot find native module 'ExpoUI'"). These inert stubs keep
// the call sites cross-platform. The `import type` is erased at build time, so it
// never loads the native module.
import type { ModifierConfig } from "@expo/ui/swift-ui/modifiers";

const noop = (type: string, params: Record<string, unknown> = {}): ModifierConfig =>
  ({ $type: type, ...params }) as unknown as ModifierConfig;

export const listRowBackground = (color: string) => noop("listRowBackground", { color });
export const listRowSeparator = (
  visibility: "automatic" | "visible" | "hidden",
  edges?: "all" | "top" | "bottom",
) => noop("listRowSeparator", { visibility, edges });
export const refreshable = (handler: () => Promise<void>) =>
  noop("refreshable", { handler });
export const controlSize = (size: string) => noop("controlSize", { size });
export const tint = (color: string) => noop("tint", { color });
export const glassEffect = (params?: Record<string, unknown>) =>
  noop("glassEffect", params ?? {});

// Profile-theming modifiers (native registry supports these even without TS
// wrappers). background paints a view; scrollContentBackground("hidden") drops
// the Form's default grouped background so a themed bg shows through;
// foregroundColor tints content; strokeBorder outlines a row.
export const background = (color: string) => noop("background", { color });
export const foregroundColor = (color: string) => noop("foregroundColor", { color });
export const scrollContentBackground = (visible: "visible" | "hidden" | "automatic") =>
  noop("scrollContentBackground", { visible });
export const cornerRadius = (radius: number) => noop("cornerRadius", { radius });
export const strokeBorder = (color: string, cornerRadius = 10, width = 1.5) =>
  noop("strokeBorder", { color, cornerRadius, shape: "roundedRectangle", style: { lineWidth: width } });
export const listStyle = (style: string) => noop("listStyle", { style });
