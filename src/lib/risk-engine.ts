import { decodeFunctionData, parseAbi, maxUint256 } from "viem";

const abi = parseAbi([
  "function approve(address spender, uint256 amount)",
  "function setApprovalForAll(address operator, bool approved)",
  "function transfer(address to, uint256 amount)",
  "function transferFrom(address from, address to, uint256 amount)"
]);

export function analyzeTransaction(data: `0x${string}`) {
  try {
    const decoded = decodeFunctionData({ abi, data });

    if (decoded.functionName === "approve") {
      const [spender, amount] = decoded.args;

      return {
        function: "approve",
        risk: amount === maxUint256 ? "HIGH" :
              amount === BigInt(0) ? "UNKNOWN" : "MEDIUM",
        spender,
        amount: amount.toString(),
        warning: amount === maxUint256
          ? "Unlimited token approval detected"
          : amount === BigInt(0)
          ? "Zero approval: possible ERC-20 revocation or NFT token ID zero"
          : "Token spending permission requested"
      };
    }

    if (decoded.functionName === "setApprovalForAll") {
      return {
        function: decoded.functionName,
        risk: decoded.args[1] ? "HIGH" : "LOW",
        operator: decoded.args[0],
        warning: decoded.args[1]
          ? "Permission to manage all NFTs in this collection"
          : "Operator permission revoked"
      };
    }

    return {
      function: decoded.functionName,
      risk: "MEDIUM",
      warning: "Verify recipient and transaction amount"
    };

  } catch {
    return {
      function: "Unknown",
      risk: "UNKNOWN",
      warning: "Transaction could not be decoded"
    };
  }
}
