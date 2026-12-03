import { describe, it, expect } from "vitest";
import { analyzeSignature } from "../src/lib/signature-engine";

const example = {
  primaryType: "Permit",
  domain: {
    name: "Example",
    chainId: 1,
    verifyingContract:
      "0x3333333333333333333333333333333333333333"
  },
  message: {
    spender:
      "0x2222222222222222222222222222222222222222",
    value: ((BigInt(2) ** BigInt(256)) - BigInt(1)).toString(),
    deadline: "4102444800"
  }
};

describe("Signature security", () => {
  it("flags Permit authorization", () => {
    expect(analyzeSignature(example, 1).risk)
      .toBe("HIGH");
  });

  it("detects maximum spending authorization", () => {
    expect(analyzeSignature(example, 1).findings.some(
      f => f.title === "Maximum spending authorization"
    )).toBe(true);
  });

  it("detects network mismatch", () => {
    expect(analyzeSignature(example, 8453).findings.some(
      f => f.title === "Network mismatch"
    )).toBe(true);
  });

  it("does not classify unsupported signatures as safe", () => {
    expect(analyzeSignature({
      ...example,
      primaryType: "UnknownType",
      message: {}
    }, 1).risk).toBe("UNKNOWN");
  });

  it("never requests a signature", () => {
    expect(analyzeSignature(example, 1).signatureRequested)
      .toBe(false);
  });
});
