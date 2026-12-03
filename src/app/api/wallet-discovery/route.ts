import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { discoverApprovals } from "@/lib/wallet-discovery";
import { z } from "zod";

const schema = z.object({
  wallet: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  network: z.enum([
    "ethereum",
    "base",
    "arbitrum"
  ])
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request));

    const result = await discoverApprovals(
      input.wallet,
      input.network
    );

    return NextResponse.json(result);

  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json({
      error: error instanceof z.ZodError
        ? "Invalid wallet address or network"
        : "Blockchain discovery failed"
    }, {
      status: error instanceof z.ZodError ? 400 : 502
    });
  }
}
