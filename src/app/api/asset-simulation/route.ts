import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { simulateAssets } from "@/lib/asset-simulation";
import { z } from "zod";

const address = z.string()
  .regex(/^0x[a-fA-F0-9]{40}$/);

const schema = z.object({
  from: address,
  to: address,
  data: z.string()
    .max(262146)
    .regex(/^0x([a-fA-F0-9]{2})*$/),
  value: z.string()
    .max(78)
    .regex(/^[0-9]+$/)
    .default("0"),
  network: z.enum([
    "ethereum",
    "base",
    "arbitrum"
  ])
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request));

    const result = await simulateAssets({
      ...input,
      data: input.data as `0x${string}`
    });

    return NextResponse.json(result);

  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json({
      error: error instanceof z.ZodError
        ? "Invalid transaction parameters"
        : "Simulation unavailable or RPC failed"
    }, {
      status: error instanceof z.ZodError ? 400 : 502
    });
  }
}
