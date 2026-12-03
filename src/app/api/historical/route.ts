import { NextResponse } from "next/server";
import { analyzeHistoricalTransaction } from "@/lib/historical-engine";
import { z } from "zod";

const schema = z.object({
  hash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  network: z.enum(["ethereum", "base", "arbitrum"])
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());

    const result = await analyzeHistoricalTransaction(
      input.hash as `0x${string}`,
      input.network
    );

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({
      error: error instanceof z.ZodError
        ? "Invalid transaction hash or network"
        : "Transaction unavailable or RPC request failed"
    }, {
      status: error instanceof z.ZodError ? 400 : 502
    });
  }
}
