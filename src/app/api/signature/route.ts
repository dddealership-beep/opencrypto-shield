import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { analyzeSignature } from "@/lib/signature-engine";
import { z } from "zod";

const schema = z.object({
  typedData: z.record(z.string(), z.unknown()),
  expectedChainId: z.union([
    z.literal(1),
    z.literal(8453),
    z.literal(42161)
  ])
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request,100000));

    return NextResponse.json(
      analyzeSignature(
        input.typedData,
        input.expectedChainId
      )
    );
  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json(
      { error: "Invalid signature data" },
      { status: 400 }
    );
  }
}
