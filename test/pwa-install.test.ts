// The footer install button is shown only where the PWA kit can really help (F2 step 3).
import { describe, expect, it } from "vitest";
import { installAvailable } from "@/components/pwa-install";

const base = { ready: true, secure: true, installed: false, serviceWorker: "active" };

describe("installAvailable", () => {
  it.each(["native", "ios", "android", "androidFirefox", "macSafari"])("shown for mode %s", (mode) => {
    expect(installAvailable({ ...base, mode })).toBe(true);
  });
  it.each(["desktop", "generic", "inApp", "insecure"])("hidden for mode %s", (mode) => {
    expect(installAvailable({ ...base, mode })).toBe(false);
  });
  it("hidden when installed, insecure, not ready, or the worker is not usable", () => {
    expect(installAvailable({ ...base, mode: "native", installed: true })).toBe(false);
    expect(installAvailable({ ...base, mode: "native", secure: false })).toBe(false);
    expect(installAvailable({ ...base, mode: "native", ready: false })).toBe(false);
    for (const serviceWorker of ["unsupported", "failed", "conflict"]) expect(installAvailable({ ...base, mode: "native", serviceWorker })).toBe(false);
    expect(installAvailable(null)).toBe(false);
  });
});
