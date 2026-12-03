import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { analyzeTransaction } from "@/lib/risk-engine";
import { z } from "zod";

const schema = z.object({
  data: z.string().regex(/^0x([a-fA-F0-9]{2})*$/)
});

export async function POST(request: Request) {
  try {
    const { data } = schema.parse(await readJsonBody(request));
    return NextResponse.json(
      analyzeTransaction(data as `0x${string}`)
    );
  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json(
      { error: "Invalid transaction data" },
      { status: 400 }
    );
  }
}
