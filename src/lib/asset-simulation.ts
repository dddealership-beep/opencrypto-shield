import {
  getAddress,
  parseAbi,
  decodeFunctionData,
  formatEther,
  formatUnits,
  maxUint256
} from "viem";

import { clients, type Network } from "./chains";
import { detectDrainerRisk } from "./drainer-engine";

const abi = parseAbi([
  "function transfer(address to,uint256 amount)",
  "function approve(address spender,uint256 amount)",
  "function transferFrom(address from,address to,uint256 amount)",
  "function setApprovalForAll(address operator,bool approved)",
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)"
]);

type AssetChange = {
  asset: string;
  type: string;
  amount: string;
  recipient: string;
  confidence: string;
};

export async function simulateAssets(input: {
  from: string;
  to: string;
  data: `0x${string}`;
  value: string;
  network: Network;
}) {
  const client = clients[input.network];

  const from = getAddress(input.from);
  const to = getAddress(input.to);
  const value = BigInt(input.value);

  const block = await client.getBlockNumber();

  const balance = await client.getBalance({
    address: from,
    blockNumber: block
  });

  const code = await client.getCode({
    address: to,
    blockNumber: block
  });

  const changes: AssetChange[] = [];

  const warnings: string[] = [];

  if (value > BigInt(0)) {
    changes.push({
      asset: "ETH",
      type: "REQUESTED_OUTFLOW",
      amount: formatEther(value),
      recipient: to,
      confidence: "TRANSACTION_INPUT"
    });
  }

  if (value > balance) {
    warnings.push(
      "Insufficient native currency balance."
    );
  }

  let executionStatus = "UNKNOWN";
  let executionError = "";
  let returnData = "0x";

  try {
    const result = await client.call({
      account: from,
      to,
      data: input.data,
      value,
      blockNumber: block
    });

    executionStatus = "CALL_SUCCEEDED";
    returnData = result.data || "0x";

  } catch (error) {
    executionStatus = "CALL_FAILED_OR_UNAVAILABLE";

    executionError = error instanceof Error
      ? error.message.slice(0, 1000)
      : "Execution check failed";
  }

  if (input.data !== "0x") {
    try {
      const decoded = decodeFunctionData({
        abi,
        data: input.data
      });

      if (
        decoded.functionName === "transfer" ||
        decoded.functionName === "approve"
      ) {
        const [recipient, amount] = decoded.args;

        const [symbol, decimals] = await Promise.all([
          client.readContract({
            address: to,
            abi,
            functionName: "symbol",
            blockNumber: block
          }).catch(() => "UNKNOWN"),

          client.readContract({
            address: to,
            abi,
            functionName: "decimals",
            blockNumber: block
          }).catch(() => null)
        ]);

        const formatted =
          amount === maxUint256 &&
          decoded.functionName === "approve"
            ? "Maximum uint256"
            : decimals === null
            ? `${amount.toString()} raw units`
            : formatUnits(amount, decimals);

        changes.push({
          asset: symbol,
          type: decoded.functionName === "transfer"
            ? "REQUESTED_TOKEN_TRANSFER"
            : "REQUESTED_PERMISSION_CHANGE",
          amount: formatted,
          recipient,
          confidence: "CALLDATA_ONLY"
        });

        if (
          decoded.functionName === "transfer" &&
          returnData ===
            "0x" + "0".repeat(64)
        ) {
          warnings.push(
            "Token call returned false."
          );
        }
      }

      if (decoded.functionName === "transferFrom") {
        const [owner, recipient, amount] = decoded.args;

        changes.push({
          asset: to,
          type: "DELEGATED_TRANSFER_REQUEST",
          amount: amount.toString() + " raw units or token ID",
          recipient,
          confidence: "CALLDATA_ONLY"
        });

        warnings.push(
          `Requested asset owner: ${owner}. Token standard not verified.`
        );
      }

      if (decoded.functionName === "setApprovalForAll") {
        const [operator, approved] = decoded.args;

        changes.push({
          asset: to,
          type: "OPERATOR_PERMISSION",
          amount: approved ? "All assets" : "Revoked",
          recipient: operator,
          confidence: "CALLDATA_ONLY"
        });
      }

    } catch {
      warnings.push(
        "Unsupported calldata. Asset effects cannot be determined."
      );
    }
  }

  if (code && code !== "0x") {
    warnings.push(
      "Destination is a contract. Internal calls and additional asset changes are not reconstructed."
    );
  }

  const risk = detectDrainerRisk(
    to,
    input.data,
    input.value
  );

  return {
    network: input.network,
    blockNumber: block.toString(),
    from,
    to,
    destinationType:
      code && code !== "0x"
        ? "CONTRACT"
        : "NO_DEPLOYED_CODE",
    executionStatus,
    executionError,
    returnData,
    nativeBalance: formatEther(balance),
    requestedNativeValue: formatEther(value),
    changes,
    risk: risk.risk,
    riskScore: risk.score,
    findings: risk.findings,
    warnings,
    coverage: "PARTIAL",
    stateDiffAvailable: false,
    gasIncluded: false,
    transactionSubmitted: false
  };
}
