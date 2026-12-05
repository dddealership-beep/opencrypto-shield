import { createPublicClient, http } from "viem";
import { mainnet, base, arbitrum } from "viem/chains";

export const clients = {
  ethereum: createPublicClient({
    chain: mainnet,
    transport: http("https://ethereum-rpc.publicnode.com"),
  }),
  base: createPublicClient({
    chain: base,
    transport: http("https://mainnet.base.org"),
  }),
  arbitrum: createPublicClient({
    chain: arbitrum,
    transport: http("https://arb1.arbitrum.io/rpc"),
  }),
};

export type Network = keyof typeof clients;

// Wallet discovery needs log queries without a known token contract address.
export const walletDiscoveryClients = {
  ethereum: createPublicClient({
    chain: mainnet,
    transport: http("https://rpc.flashbots.net", { timeout: 5000, retryCount: 0 }),
  }),
  base: createPublicClient({
    chain: base,
    transport: http("https://base.gateway.tenderly.co", { timeout: 5000, retryCount: 0 }),
  }),
  arbitrum: clients.arbitrum,
};
