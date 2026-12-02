// LM-SEC-06: a visitor-sent oai-authenticated-user-* header must not make
// anyone a signed-in user on the self-hosted server.
import { afterEach, describe, expect, it, vi } from "vitest";

const forged = new Headers({
  "oai-authenticated-user-id": "victim_user_1",
  "oai-authenticated-user-email": "victim@example.org",
});
vi.mock("next/headers", () => ({ headers: async () => forged }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));

import { getChatGPTUser, platformIdentityTrusted } from "@/app/chatgpt-auth";

const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process!.env!;
afterEach(() => { delete ENV.USAM_TRUST_PLATFORM_IDENTITY; });

describe("platform identity headers (LM-SEC-06)", () => {
  it("are ignored by default: a forged header gives no user", async () => {
    delete ENV.USAM_TRUST_PLATFORM_IDENTITY;
    expect(platformIdentityTrusted()).toBe(false);
    expect(await getChatGPTUser()).toBeNull();
  });

  it("any value other than 1 still ignores them", async () => {
    for (const v of ["true", "yes", "0", ""]) {
      ENV.USAM_TRUST_PLATFORM_IDENTITY = v;
      expect(await getChatGPTUser(), v).toBeNull();
    }
  });

  it("are read only when USAM_TRUST_PLATFORM_IDENTITY=1 (behind a platform that sets and strips them)", async () => {
    ENV.USAM_TRUST_PLATFORM_IDENTITY = "1";
    expect(await getChatGPTUser()).toMatchObject({ userId: "victim_user_1", email: "victim@example.org" });
  });
});
