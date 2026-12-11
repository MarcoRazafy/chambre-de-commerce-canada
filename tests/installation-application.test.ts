import { describe, expect, it } from "vitest";
import { guideDe, reconnaitreAppareil } from "@/lib/installation-application";

const UA = {
  chromeWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  edgeWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0",
  firefoxWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:144.0) Gecko/20100101 Firefox/144.0",
  safariMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
  chromeMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  chromeLinux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  chromebook: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
  safariIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1",
  chromeIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0.0.0 Mobile/15E148 Safari/604.1",
};

describe("l'appareil et le navigateur", () => {
  it.each([
    ["chromeWindows", "windows", "chrome", "chromium"],
    ["edgeWindows", "windows", "edge", "chromium"],
    ["firefoxWindows", "windows", "firefox", null],
    ["safariMac", "mac", "safari", "safari-mac"],
    ["chromeMac", "mac", "chrome", "chromium"],
    ["chromeLinux", "linux", "chrome", "chromium"],
    ["chromebook", "chromebook", "chrome", "chromium"],
    ["chromeAndroid", "android", "chrome", "android"],
    ["samsung", "android", "samsung", "android"],
    ["safariIphone", "ios", "safari", "ios"],
    ["chromeIphone", "ios", "chrome", "ios"],
  ] as const)("%s : %s, %s, guide %s", (cle, appareil, navigateur, guide) => {
    const r = reconnaitreAppareil(UA[cle]);
    expect(r).toEqual({ appareil, navigateur });
    expect(guideDe(r.appareil, r.navigateur)).toBe(guide);
  });

  it("un iPad se présente comme un Mac, mais il est tactile", () => {
    expect(reconnaitreAppareil(UA.safariMac, true)).toEqual({ appareil: "ios", navigateur: "safari" });
  });

  it("identifiant inconnu : pas de guide", () => {
    const r = reconnaitreAppareil("curl/8.0");
    expect(r).toEqual({ appareil: null, navigateur: "autre" });
    expect(guideDe(r.appareil, r.navigateur)).toBeNull();
  });
});
