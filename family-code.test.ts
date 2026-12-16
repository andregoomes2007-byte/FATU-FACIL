import { describe, expect, it } from "vitest";
import { formatCode, isValidCode, normalizeCode } from "@/lib/finance";

describe("family code", () => {
  it("accepts 8 characters in the allowed alphabet, in any case or with a dash", () => {
    expect(isValidCode("K7M2-9QXP")).toBe(true);
    expect(isValidCode("k7m2 9qxp")).toBe(true);
  });

  it("rejects wrong length and look-alike characters", () => {
    expect(isValidCode("K7M2-9QX")).toBe(false);
    expect(isValidCode("K7M2-9QXPP")).toBe(false);
    expect(isValidCode("K7M2-9Q0P")).toBe(false);
    expect(isValidCode("K7M2-9QIP")).toBe(false);
  });

  it("normalizes and formats for display", () => {
    expect(normalizeCode(" k7m2-9qxp ")).toBe("K7M29QXP");
    expect(formatCode("k7m29qxp")).toBe("K7M2-9QXP");
  });
});
