export type Appareil = "windows" | "mac" | "linux" | "chromebook" | "android" | "ios";
export type Navigateur = "chrome" | "edge" | "safari" | "firefox" | "samsung" | "autre";
export type Guide = "chromium" | "safari-mac" | "android" | "ios";

export const NOMS_APPAREILS: Record<Appareil, string> = {
  windows: "Windows",
  mac: "Mac",
  linux: "Linux",
  chromebook: "Chromebook",
  android: "Android",
  ios: "iPhone ou iPad",
};

export const NOMS_NAVIGATEURS: Record<Navigateur, string> = {
  chrome: "Chrome",
  edge: "Edge",
  safari: "Safari",
  firefox: "Firefox",
  samsung: "Samsung Internet",
  autre: "Navigateur",
};

export function reconnaitreAppareil(ua: string, tactile = false): { appareil: Appareil | null; navigateur: Navigateur } {
  const appareil: Appareil | null =
    /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && tactile)
      ? "ios"
      : /android/i.test(ua)
        ? "android"
        : /cros/i.test(ua)
          ? "chromebook"
          : /windows/i.test(ua)
            ? "windows"
            : /macintosh|mac os x/i.test(ua)
              ? "mac"
              : /linux/i.test(ua)
                ? "linux"
                : null;
  const navigateur: Navigateur = /samsungbrowser/i.test(ua)
    ? "samsung"
    : /edg(a|ios)?\//i.test(ua)
      ? "edge"
      : /firefox|fxios/i.test(ua)
        ? "firefox"
        : /chrome|crios|chromium/i.test(ua)
          ? "chrome"
          : /safari/i.test(ua)
            ? "safari"
            : "autre";
  return { appareil, navigateur };
}

export function guideDe(appareil: Appareil | null, navigateur: Navigateur): Guide | null {
  if (appareil === "ios") return "ios";
  if (appareil === "android") return "android";
  if (appareil === "mac" && navigateur === "safari") return "safari-mac";
  if (appareil && (navigateur === "chrome" || navigateur === "edge")) return "chromium";
  return null;
}
