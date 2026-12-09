import { describe, expect, it } from "vitest";
import { CLOUD_CONFIG } from "@/lib/cloud/config";
import { keyBytes } from "./PushService";

describe("web push key", () => {
  it("turns the base64url public key into the 65-byte P-256 point", () => {
    const bytes = keyBytes(CLOUD_CONFIG.pushPublicKey);
    expect(bytes).toHaveLength(65);
    expect(bytes[0]).toBe(4); // uncompressed point
    expect(Array.from(keyBytes("AQID_-8"))).toEqual([1, 2, 3, 255, 239]);
  });
});
