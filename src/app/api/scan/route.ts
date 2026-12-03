import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { scanAddress } from "@/lib/scanner";
import { z } from "zod";

const schema = z.object({
  address: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  network: z.enum(["ethereum", "base", "arbitrum"])
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request));
    const result = await scanAddress(
      input.address,
      input.network
    );
    return NextResponse.json(result);
  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json({
      error: error instanceof z.ZodError
        ? "Invalid address or network"
        : "Blockchain request failed"
    }, { status: error instanceof z.ZodError ? 400 : 502 });
  }
}
