import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { clients } from "@/lib/chains";
import { getAddress } from "viem";
import { z } from "zod";

const schema = z.object({
  from: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  to: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  data: z.string().max(262146).regex(/^0x([a-fA-F0-9]{2})*$/),
  value: z.string().max(78).regex(/^[0-9]+$/).default("0"),
  network: z.enum(["ethereum", "base", "arbitrum"])
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request));
    const client = clients[input.network];

    const transaction = {
      account: getAddress(input.from),
      to: getAddress(input.to),
      data: input.data as `0x${string}`,
      value: BigInt(input.value)
    };

    const result = await client.call(transaction);

    return NextResponse.json({
      status: "CALL_SUCCEEDED",
      network: input.network,
      returnData: result.data || "0x",
      risk: "UNKNOWN",
      warning: "Successful execution does not guarantee safety.",
      transactionSubmitted: false
    });

  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        error: "Invalid transaction parameters"
      }, { status: 400 });
    }

    return NextResponse.json({
      status: "CALL_FAILED",
      risk: "UNKNOWN",
      warning: "Execution reverted or RPC request failed.",
      transactionSubmitted: false
    }, { status: 422 });
  }
}
