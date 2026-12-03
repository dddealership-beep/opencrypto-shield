import {
  decodeFunctionData,
  parseAbi,
  maxUint256,
  isAddress
} from "viem";

const abi = parseAbi([
  "function approve(address spender, uint256 amount)",
  "function setApprovalForAll(address operator, bool approved)",
  "function transfer(address to, uint256 amount)",
  "function transferFrom(address from, address to, uint256 amount)",
  "function permit(address owner,address spender,uint256 value,uint256 deadline,uint8 v,bytes32 r,bytes32 s)",
  "function safeTransferFrom(address from,address to,uint256 tokenId)"
]);

const PERMIT2 =
  "0x000000000022d473030f116ddee9f6b43ac78ba3";

type Finding = {
  title: string;
  severity: string;
  description: string;
};

export function detectDrainerRisk(
  to: string,
  data: `0x${string}`,
  value: string
) {
  const findings: Finding[] = [];

  let score = 0;
  let recognized = false;

  function add(
    title: string,
    severity: string,
    description: string,
    points: number
  ) {
    findings.push({ title, severity, description });
    score += points;
  }

  if (!isAddress(to)) {
    throw new Error("Invalid destination address");
  }

  if (BigInt(value) > BigInt(0)) {
    add(
      "Native currency transfer",
      "MEDIUM",
      "This transaction includes a native currency payment.",
      30
    );
  }

  if (to.toLowerCase() === PERMIT2) {
    add(
      "Permit2 interaction",
      "HIGH",
      "Inspect the requested Permit2 permissions and expiration.",
      70
    );
  }

  if (data === "0x") {
    recognized = true;
  } else {
    try {
      const decoded = decodeFunctionData({ abi, data });
      recognized = true;

      switch (decoded.functionName) {
        case "approve": {
          const [spender, amount] = decoded.args;

          if (amount === maxUint256) {
            add(
              "Unlimited approval",
              "HIGH",
              `Spender ${spender} receives unlimited token allowance.`,
              85
            );
          } else if (amount > BigInt(0)) {
            add(
              "Token spending permission",
              "MEDIUM",
              `Spender ${spender} may receive a finite ERC-20 allowance or permission over an NFT token ID.`,
              40
            );
          } else {
            recognized = false;
            add(
              "Ambiguous zero approval",
              "UNKNOWN",
              "May revoke an ERC-20 allowance, or approve NFT token ID zero. Contract type is not verified.",
              0
            );
          }

          break;
        }

        case "setApprovalForAll": {
          const [operator, approved] = decoded.args;

          if (approved) {
            add(
              "Collection-wide operator permission",
              "HIGH",
              `Operator ${operator} can manage collection assets.`,
              90
            );
          } else {
            add(
              "Operator revocation",
              "LOW",
              "Collection operator permission is being removed.",
              0
            );
          }

          break;
        }

        case "permit":
          add(
            "Permit authorization",
            "HIGH",
            "A signed token spending authorization is being submitted.",
            75
          );
          break;

        case "transferFrom":
        case "safeTransferFrom":
          add(
            "Delegated asset transfer",
            "MEDIUM",
            "Assets may be transferred from another address.",
            45
          );
          break;

        case "transfer":
          add(
            "Token transfer",
            "MEDIUM",
            "Verify the recipient and amount.",
            30
          );
          break;
      }
    } catch {
      add(
        "Unknown contract interaction",
        "UNKNOWN",
        "This function is not supported by the current decoder.",
        0
      );
    }
  }

  score = Math.min(score, 100);

  const risk =
    score >= 70 ? "HIGH" :
    !recognized ? "UNKNOWN" :
    score >= 30 ? "MEDIUM" : "LOW";

  return {
    destination: to,
    score,
    risk,
    recognized,
    findings,
    warning:
      "Heuristic analysis only. A low score does not guarantee safety.",
    transactionSubmitted: false
  };
}
