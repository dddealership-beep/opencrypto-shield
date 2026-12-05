import {
  getAddress,
  parseAbi,
  parseAbiItem,
  maxUint256,
  formatUnits
} from "viem";

import { walletDiscoveryClients, type Network } from "./chains";

const approvalEvent = parseAbiItem(
  "event Approval(address indexed owner, address indexed spender, uint256 value)"
);

const abi = parseAbi([
  "function allowance(address owner,address spender) view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)"
]);

export async function discoverApprovals(
  input: string,
  network: Network
) {
  const wallet = getAddress(input);
  const client = walletDiscoveryClients[network];

  const latest = await client.getBlockNumber();
  const window = BigInt(2000);

  const start = latest > window
    ? latest - window
    : BigInt(0);

  const pairs = new Map<string, {
    token: `0x${string}`;
    spender: `0x${string}`;
  }>();

  const failedRanges: string[] = [];
  let scannedRanges = 0;

  for (
    let from = start;
    from <= latest;
    from += BigInt(500)
  ) {
    const end = from + BigInt(499);
    const to = end > latest ? latest : end;

    try {
      const logs = await client.getLogs({
        event: approvalEvent,
        args: { owner: wallet },
        fromBlock: from,
        toBlock: to,
        strict: true
      });
      scannedRanges++;

      for (const log of logs) {
        const spender = log.args.spender;

        if (!spender) continue;

        const key =
          `${log.address}:${spender}`.toLowerCase();

        pairs.set(key, {
          token: log.address,
          spender
        });
      }
    } catch {
      failedRanges.push(`${from}-${to}`);
    }
  }

  if (scannedRanges === 0) {
    throw new Error("Approval log history is unavailable");
  }

  const approvals = [];
  let failedChecks = 0;

  const selected = Array.from(pairs.values()).slice(0, 30);

  for (const pair of selected) {
    try {
      const [allowance, balance] = await Promise.all([
        client.readContract({
          address: pair.token,
          abi,
          functionName: "allowance",
          args: [wallet, pair.spender],
          blockNumber: latest
        }),
        client.readContract({
          address: pair.token,
          abi,
          functionName: "balanceOf",
          args: [wallet],
          blockNumber: latest
        })
      ]);

      if (allowance === BigInt(0)) continue;

      const [symbol, decimals] = await Promise.all([
        client.readContract({
          address: pair.token,
          abi,
          functionName: "symbol"
        }).catch(() => "UNKNOWN"),

        client.readContract({
          address: pair.token,
          abi,
          functionName: "decimals"
        }).catch(() => null)
      ]);

      const unlimited = allowance === maxUint256;
      const exposed = allowance > balance
        ? balance
        : allowance;

      approvals.push({
        token: pair.token,
        spender: pair.spender,
        symbol,
        allowanceRaw: allowance.toString(),
        allowance: unlimited
          ? "Unlimited"
          : decimals === null
          ? allowance.toString()
          : formatUnits(allowance, decimals),
        exposedRaw: exposed.toString(),
        exposed: decimals === null
          ? exposed.toString()
          : formatUnits(exposed, decimals),
        decimalsKnown: decimals !== null,
        unlimited,
        risk: unlimited ? "HIGH" : "MEDIUM"
      });

    } catch {
      failedChecks++;
    }
  }

  approvals.sort(
    (a, b) => Number(b.unlimited) - Number(a.unlimited)
  );

  return {
    wallet,
    network,
    fromBlock: start.toString(),
    toBlock: latest.toString(),
    discoveredPairs: pairs.size,
    checkedPairs: selected.length,
    activeApprovals: approvals.length,
    highRisk: approvals.filter(
      a => a.risk === "HIGH"
    ).length,
    failedChecks,
    failedRanges,
    truncated: pairs.size > selected.length,
    approvals,
    coverage: "LIMITED",
    warning: failedRanges.length || failedChecks
      ? "Some blocks or approvals could not be checked. Active permissions may be missing."
      : "This report covers recent ERC-20 approvals only. Older permissions may be missing."
  };
}
