import { isAddress } from "viem";

type Finding = {
  title: string;
  severity: string;
  description: string;
};

function numeric(value: unknown): bigint | null {
  try {
    if (typeof value === "number" &&
        !Number.isSafeInteger(value)) return null;

    if (typeof value !== "string" &&
        typeof value !== "number") return null;

    if (!/^(0x[0-9a-fA-F]+|[0-9]+)$/.test(String(value))) {
      return null;
    }

    return BigInt(value);
  } catch {
    return null;
  }
}

export function analyzeSignature(
  input: Record<string, unknown>,
  expectedChainId: number
) {
  const findings: Finding[] = [];
  let score = 0;

  function add(
    title: string,
    severity: string,
    description: string,
    points: number
  ) {
    findings.push({ title, severity, description });
    score += points;
  }

  const domain = input.domain as
    Record<string, unknown> | undefined;

  const message = input.message as
    Record<string, unknown> | undefined;

  const primaryType = String(input.primaryType || "");

  if (!domain || !message ||
      typeof domain !== "object" ||
      typeof message !== "object") {
    throw new Error("Invalid typed data");
  }

  const supported = [
    "Permit",
    "PermitSingle",
    "PermitBatch",
    "PermitTransferFrom",
    "PermitBatchTransferFrom"
  ];

  const recognized = supported.includes(primaryType);

  if (recognized) {
    add(
      "Spending authorization",
      "HIGH",
      "This signature may authorize token spending.",
      70
    );
  } else {
    add(
      "Unsupported signature type",
      "UNKNOWN",
      "The current engine cannot fully interpret this signature.",
      0
    );
  }

  const chainId = numeric(domain.chainId);

  if (chainId === null) {
    add(
      "Missing or invalid chain ID",
      "HIGH",
      "The signing network cannot be verified.",
      40
    );
  } else if (chainId !== BigInt(expectedChainId)) {
    add(
      "Network mismatch",
      "HIGH",
      "The requested signature uses a different network.",
      90
    );
  }

  const contract = String(domain.verifyingContract || "");

  if (!isAddress(contract)) {
    add(
      "Invalid verifying contract",
      "HIGH",
      "The verifying contract is missing or invalid.",
      50
    );
  }

  const spender = message.spender;

  if (typeof spender === "string" && isAddress(spender)) {
    add(
      "Spender identified",
      "INFO",
      `Requested spender: ${spender}`,
      0
    );
  }

  function inspect(
    value: unknown,
    path: string,
    depth = 0
  ) {
    if (depth > 12 || !value ||
        typeof value !== "object") return;

    for (const [key, val] of Object.entries(value)) {
      const currentPath = `${path}.${key}`;
      const lower = key.toLowerCase();
      const number = numeric(val);

      if (
        ["amount", "value"].includes(lower) &&
        number !== null
      ) {
        const max160 =
          (BigInt(2) ** BigInt(160)) - BigInt(1);

        const max256 =
          (BigInt(2) ** BigInt(256)) - BigInt(1);

        if (number === max160 || number === max256) {
          add(
            "Maximum spending authorization",
            "HIGH",
            `Maximum integer amount at ${currentPath}.`,
            30
          );
        }
      }

      if (
        ["deadline", "expiration", "sigdeadline"]
          .includes(lower) &&
        number !== null
      ) {
        const now = BigInt(
          Math.floor(Date.now() / 1000)
        );

        if (number <= now) {
          add(
            "Expired authorization",
            "INFO",
            `${currentPath} is in the past.`,
            0
          );
        } else if (
          number > now + BigInt(86400 * 30)
        ) {
          add(
            "Long-lived authorization",
            "MEDIUM",
            `${currentPath} exceeds 30 days.`,
            20
          );
        }
      }

      if (typeof val === "object" && val !== null) {
        inspect(val, currentPath, depth + 1);
      }
    }
  }

  inspect(message, "message");

  score = Math.min(score, 100);

  return {
    primaryType,
    recognized,
    domainName: String(domain.name || "Unknown"),
    chainId: chainId?.toString() || "Unknown",
    expectedChainId,
    verifyingContract: contract,
    score,
    risk: score >= 70
      ? "HIGH"
      : !recognized
      ? "UNKNOWN"
      : score >= 30
      ? "MEDIUM"
      : "LOW",
    findings,
    warning:
      "Heuristic analysis only. Contract identity and actual signature effects are not verified.",
    signatureRequested: false,
    transactionSubmitted: false
  };
}
