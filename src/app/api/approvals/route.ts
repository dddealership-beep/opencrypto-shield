import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { clients } from "@/lib/chains";
import { getAddress, parseAbi, maxUint256 } from "viem";
import { z } from "zod";

const schema = z.object({
  wallet: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  token: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  spender: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  network: z.enum(["ethereum", "base", "arbitrum"])
});

const abi = parseAbi([
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)"
]);

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request));

    const client = clients[input.network];
    const wallet = getAddress(input.wallet);
    const token = getAddress(input.token);
    const spender = getAddress(input.spender);

    const [allowance, balance, code] = await Promise.all([
      client.readContract({
        address: token,
        abi,
        functionName: "allowance",
        args: [wallet, spender]
      }),
      client.readContract({
        address: token,
        abi,
        functionName: "balanceOf",
        args: [wallet]
      }),
      client.getCode({ address: spender })
    ]);

    const unlimited = allowance === maxUint256;
    const exposed = allowance > balance ? balance : allowance;

    const risk = unlimited
      ? "HIGH"
      : allowance > BigInt(0)
      ? "MEDIUM"
      : "LOW";

    return NextResponse.json({
      network: input.network,
      wallet,
      token,
      spender,
      allowance: allowance.toString(),
      tokenBalance: balance.toString(),
      potentiallyExposedRaw: exposed.toString(),
      unlimited,
      spenderHasCode: !!code && code !== "0x",
      risk,
      warning: unlimited
        ? "Unlimited spending permission"
        : allowance > BigInt(0)
        ? "Active token spending permission"
        : "No active allowance for this spender"
    });

  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json({
      error: error instanceof z.ZodError
        ? "Invalid input"
        : "Unable to read token allowance"
    }, {
      status: error instanceof z.ZodError ? 400 : 502
    });
  }
}
