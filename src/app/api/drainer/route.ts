import {BodyError,readJsonBody} from "@/lib/request-body.mjs";
import { NextResponse } from "next/server";
import { detectDrainerRisk } from "@/lib/drainer-engine";
import { z } from "zod";

const schema = z.object({
  to: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  data: z.string()
    .max(262146)
    .regex(/^0x([a-fA-F0-9]{2})*$/),
  value: z.string()
    .max(78)
    .regex(/^[0-9]+$/)
    .default("0")
});

export async function POST(request: Request) {
  try {
    const input = schema.parse(await readJsonBody(request));

    const result = detectDrainerRisk(
      input.to,
      input.data as `0x${string}`,
      input.value
    );

    return NextResponse.json(result);

  } catch (error) {
    if(error instanceof BodyError)return NextResponse.json({error:error.message},{status:error.status});
    return NextResponse.json(
      { error: "Invalid transaction parameters" },
      { status: 400 }
    );
  }
}
