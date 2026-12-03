import { clients, type Network } from "./chains";
import { detectDrainerRisk } from "./drainer-engine";
import { formatEther } from "viem";

export async function analyzeHistoricalTransaction(
  hash: `0x${string}`,
  network: Network
) {
  const client = clients[network];

  const [tx, receipt] = await Promise.all([
    client.getTransaction({ hash }),
    client.getTransactionReceipt({ hash })
  ]);

  if (!tx.to) {
    return {
      hash,
      network,
      risk: "UNKNOWN",
      warning: "Contract creation is not supported.",
      transactionSubmitted: false
    };
  }

  const analysis = detectDrainerRisk(
    tx.to,
    tx.input,
    tx.value.toString()
  );

  return {
    ...analysis,
    hash,
    network,
    from: tx.from,
    to: tx.to,
    blockNumber: receipt.blockNumber.toString(),
    transactionStatus: receipt.status,
    value: formatEther(tx.value),
    gasUsed: receipt.gasUsed.toString(),
    calldata: tx.input,
    logCount: receipt.logs.length,
    analysisType: "HISTORICAL_TRANSACTION",
    transactionSubmitted: false,
    warning:
      "Historical calldata analysis. This does not prove malicious activity or reconstruct all internal calls."
  };
}
