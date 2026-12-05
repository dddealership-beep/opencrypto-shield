import { beforeEach, describe, expect, it, vi } from "vitest";
import { discoverApprovals } from "../src/lib/wallet-discovery";

const client = vi.hoisted(() => ({
  getBlockNumber: vi.fn(),
  getLogs: vi.fn(),
}));

vi.mock("../src/lib/chains", () => ({
  walletDiscoveryClients: { ethereum: client },
}));

const wallet = "0x0000000000000000000000000000000000000001";

describe("wallet approval coverage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    client.getBlockNumber.mockResolvedValue(1500n);
  });

  it("reports an empty result if all requested ranges were checked", async () => {
    client.getLogs.mockResolvedValue([]);

    await expect(discoverApprovals(wallet, "ethereum")).resolves.toMatchObject({
      activeApprovals: 0,
      failedRanges: [],
    });
  });

  it("reports gaps when only some ranges succeed", async () => {
    client.getLogs.mockResolvedValue([]).mockRejectedValueOnce(new Error("RPC unavailable"));

    await expect(discoverApprovals(wallet, "ethereum")).resolves.toMatchObject({
      failedRanges: ["0-499"],
      warning: expect.stringContaining("could not be checked"),
    });
  });

  it("fails when no log range could be checked", async () => {
    client.getLogs.mockRejectedValue(new Error("RPC unavailable"));

    await expect(discoverApprovals(wallet, "ethereum")).rejects.toThrow("Approval log history is unavailable");
  });
});
