import { clients, type Network } from "./chains";
import { getAddress, formatEther } from "viem";

export async function scanAddress(
  input: string,
  network: Network
) {
  const address = getAddress(input);
  const client = clients[network];

  const [code, balance, block] = await Promise.all([
    client.getCode({ address }),
    client.getBalance({ address }),
    client.getBlockNumber()
  ]);

  const isContract = !!code && code !== "0x";

  return {
    address,
    network,
    type: isContract ? "Smart Contract" : "No deployed code",
    balance: formatEther(balance),
    block: block.toString(),
    risk: "UNKNOWN",
    bytecodeSize: code ? (code.length - 2) / 2 : 0,
    warning: "Address inspection alone cannot establish safety."
  };
}
