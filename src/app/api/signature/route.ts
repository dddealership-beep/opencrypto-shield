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
    const raw = await request.text();

    if (raw.length > 100000) {
      return NextResponse.json(
        { error: "Request too large" },
        { status: 413 }
      );
    }

    const input = schema.parse(JSON.parse(raw));

    return NextResponse.json(
      analyzeSignature(
        input.typedData,
        input.expectedChainId
      )
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid signature data" },
      { status: 400 }
    );
  }
}
