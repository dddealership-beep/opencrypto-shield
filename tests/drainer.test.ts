import { describe, it, expect } from "vitest";
import {
  encodeFunctionData,
  parseAbi,
  maxUint256
} from "viem";

import {
  detectDrainerRisk
} from "../src/lib/drainer-engine";

const destination =
  "0xdAC17F958D2ee523a2206206994597C13D831ec7";

const spender =
  "0x1111111111111111111111111111111111111111";

const abi = parseAbi([
  "function approve(address spender,uint256 amount)",
  "function setApprovalForAll(address operator,bool approved)"
]);

describe("OpenCrypto Shield risk engine", () => {

  it("detects unlimited approval", () => {

    const data = encodeFunctionData({
      abi,
      functionName: "approve",
      args: [spender, maxUint256]
    });

    const result = detectDrainerRisk(
      destination, data, "0"
    );

    expect(result.risk).toBe("HIGH");
    expect(result.score).toBe(85);

  });

  it("detects finite approval", () => {

    const data = encodeFunctionData({
      abi,
      functionName: "approve",
      args: [spender, BigInt(1000)]
    });

    expect(
      detectDrainerRisk(destination, data, "0").risk
    ).toBe("MEDIUM");

  });

  it("flags ambiguous zero approval", () => {

    const data = encodeFunctionData({
      abi,
      functionName: "approve",
      args: [spender, BigInt(0)]
    });

    expect(
      detectDrainerRisk(destination, data, "0").risk
    ).toBe("UNKNOWN");

  });

  it("detects collection-wide NFT permissions", () => {

    const data = encodeFunctionData({
      abi,
      functionName: "setApprovalForAll",
      args: [spender, true]
    });

    expect(
      detectDrainerRisk(destination, data, "0").risk
    ).toBe("HIGH");

  });

  it("recognizes NFT permission revocation", () => {

    const data = encodeFunctionData({
      abi,
      functionName: "setApprovalForAll",
      args: [spender, false]
    });

    expect(
      detectDrainerRisk(destination, data, "0").risk
    ).toBe("LOW");

  });

  it("does not classify unknown calldata as safe", () => {

    expect(
      detectDrainerRisk(
        destination, "0xdeadbeef", "0"
      ).risk
    ).toBe("UNKNOWN");

  });

  it("detects native currency transfers", () => {

    expect(
      detectDrainerRisk(
        destination, "0x", "1000000000000000000"
      ).risk
    ).toBe("MEDIUM");

  });

  it("never submits transactions", () => {

    expect(
      detectDrainerRisk(destination, "0x", "0")
        .transactionSubmitted
    ).toBe(false);

  });

});
