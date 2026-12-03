import { NextRequest, NextResponse } from "next/server";
import { parseKeyConfig } from "@/lib/api-keys.mjs";
import { adminAuthorized, resolveAdminHash, redisConfig, managedKeys, combineKeys, getUsage, issueManagedKey, revokeManagedKey } from "@/lib/admin-store.mjs";

import { isPlan, setAccountPlan } from "@/lib/plans.mjs";
import { normalizeEmail } from "@/lib/account-store.mjs";

function reply(body: unknown, status=200) {
  return NextResponse.json(body, {status, headers: {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"}});
}
function guard(req: NextRequest) {
  let hash: string | null;
  try { hash=resolveAdminHash(); } catch { return reply({error:"Admin credential configuration invalid. Check the server secret format."},503); }
  if (!hash) return reply({error:"Admin access not configured"},503);
  if (!adminAuthorized(req.headers.get("authorization"),hash)) return reply({error:"Unauthorized: use the complete admin login secret (ocsa_ + 64 hex characters)."},401);
  return null;
}
// Only a successfully authenticated operator receives storage diagnostics.
// Never forward upstream response bodies, URLs, credentials or stack traces.
function storageFailure(stage: string, error: unknown) {
  const code=error instanceof Error && /^REDIS_(?:HTTP_[1-5][0-9]{2}|TIMEOUT|NETWORK|RESPONSE_FORMAT|COMMAND_FAILED)$/.test(error.message) ? error.message : "CHECK_CONFIGURATION_OR_DATA";
  return reply({error:`${stage}: ${code}`,stage,code},503);
}
export async function GET(req: NextRequest) {
  const denied=guard(req); if(denied) return denied;
  let stage="Redis settings";
  try {
    const config=redisConfig();
    if (!config) return reply({error:"Redis not configured: set OCS_REDIS_REST_URL and OCS_REDIS_REST_TOKEN."},503);
    stage="Environment API keys";
    const env=parseKeyConfig(process.env.OCS_API_KEYS_JSON);
    stage="Redis key registry (HGETALL)";
    const managed=await managedKeys(config);
    stage="API key registry validation";
    combineKeys(env,managed);
    const keys=[...env.map(k=>({id:k.id,limitPerMinute:k.limitPerMinute,source:"environment"})),...managed.map(k=>({id:k.id,limitPerMinute:k.limitPerMinute,source:"managed"}))];
    stage="Redis usage statistics (HGETALL)";
    const usage=await getUsage(config);
    return reply({keys, usage, storage:"REDIS", quotaStorage:"PROCESS_MEMORY", counting:"API admission decisions, not execution outcomes; best effort"});
  } catch (error) { return storageFailure(stage,error); }
}
export async function POST(req: NextRequest) {
  const denied=guard(req); if(denied) return denied;
  let body: {action?:unknown;id?:unknown;limit?:unknown;email?:unknown;plan?:unknown};
  try {
    // Limit actual streamed bytes, not just Content-Length.
    const reader=req.body?.getReader(); if(!reader) return reply({error:"Missing body"},400);
    const decoder=new TextDecoder(); let text="", bytes=0;
    for(;;){const {done,value}=await reader.read(); if(done)break; bytes+=value.byteLength; if(bytes>4096){await reader.cancel();return reply({error:"Request too large"},413);} text+=decoder.decode(value,{stream:true});}
    body=JSON.parse(text+decoder.decode());
    if(body?.action==="set-plan") {
      if(typeof body.id!=="string"||!/^[a-f0-9]{32}$/.test(body.id)||!isPlan(body.plan))return reply({error:"Invalid account ID or plan"},400);
      let email:string;try{email=normalizeEmail(body.email);}catch{return reply({error:"Invalid email"},400);}
      try{const config=redisConfig();if(!config)return reply({error:"Configure Redis"},503);
        return await setAccountPlan(config,body.id,email,body.plan)?reply({updated:true}):reply({error:"Account not found or ID does not match"},404);
      }catch{return reply({error:"Plan assignment unavailable"},503);}
    }
    if(!body || typeof body!=="object" || !["create","revoke"].includes(String(body.action)) || typeof body.id!=="string" || !/^managed-[a-zA-Z0-9_-]{1,40}$/.test(body.id)) return reply({error:"Invalid action or managed key ID"},400);
    if(body.action==="create" && (typeof body.limit!=="number" || !Number.isInteger(body.limit) || body.limit<1 || body.limit>600)) return reply({error:"Limit must be an integer from 1 to 600"},400);
  } catch {return reply({error:"Invalid request"},400);}
  try {
    const config=redisConfig(); if(!config) return reply({error:"Configure Redis before managing keys"},503);
    const env=parseKeyConfig(process.env.OCS_API_KEYS_JSON);
    const id=body.id as string;
    if(env.some(k=>k.id===id)) return reply({error:"Environment keys are read-only here"},409);
    if(body.action==="revoke") return (await revokeManagedKey(config,id))?reply({revoked:true}):reply({error:"Managed key not found"},404);
    // The create operation is atomic in Redis; no plaintext key is persisted.
    const result=await issueManagedKey(config,id,body.limit as number,env);
    return reply(result,201);
  } catch (error) {
    if(error instanceof Error && error.message==="Key ID exists or registry is full") return reply({error:error.message},409);
    return reply({error:"Admin storage or configuration unavailable"},503);
  }
}
