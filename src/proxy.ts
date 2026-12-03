import { NextRequest, NextResponse } from "next/server";
import { protectRequest } from "@/lib/api-protection";
import { authenticateApi, parseKeyConfig } from "@/lib/api-keys.mjs";
import { redisConfig, managedKeys, combineKeys, recordAdmission } from "@/lib/admin-store.mjs";

export async function proxy(request: NextRequest) {
  const path=request.nextUrl.pathname;
  // Admin routes authenticate separately and never consume public quotas.
  if(path==="/api/admin"||path==="/api/account") return NextResponse.next();
  if(path.startsWith("/api/")) {
    let config: ReturnType<typeof redisConfig> = null;
    try { config=redisConfig(); } catch { /* malformed analytics config cannot expose protected keys */ }
    let identity: string|undefined;
    async function count(decision:string) {
      try { await recordAdmission(config,path,decision,identity); } catch { /* best-effort analytics; no secrets or payloads logged */ }
    }
    async function fail(status:number,error:string,decision:string,headers:Record<string,string>={}) {
      await count(decision);
      return NextResponse.json({error},{status,headers:{"Cache-Control":"no-store",...headers}});
    }
    const length=Number(request.headers.get("content-length")||"0");
    if(length>300000) return fail(413,"Request too large","invalid_size");
    let auth:ReturnType<typeof authenticateApi>;
    try {
      const header=request.headers.get("authorization");
      const env=parseKeyConfig(process.env.OCS_API_KEYS_JSON);
      // A present but malformed Redis config fails closed for key authentication.
      const registry=header===null?[]:await managedKeys(redisConfig());
      auth=authenticateApi(header,combineKeys(env,registry));
    } catch {return fail(503,"API key configuration unavailable","unavailable");}
    if(auth.kind==="invalid") return fail(401,"Invalid API key","unauthorized",{"WWW-Authenticate":"Bearer"});
    identity=auth.kind==="key"?`developer:${auth.id}`:"public";
    if(auth.kind==="public"&&process.env.OCS_API_REQUIRE_KEY==="true"&&path!=="/api/health") return fail(401,"API key required","unauthorized",{"WWW-Authenticate":"Bearer"});
    const limit=auth.kind==="key"?auth.limitPerMinute:30;
    const result=protectRequest(auth.kind==="key"?`developer:${auth.id}`:"public:shared",limit);
    if(!result.allowed) return fail(429,"Rate limit exceeded","rate_limited",{"Retry-After":String(result.retryAfter),"X-RateLimit-Limit":String(limit),"X-RateLimit-Remaining":"0"});
    await count("admitted");
    const response=NextResponse.next();
    response.headers.set("X-RateLimit-Limit",String(limit));
    response.headers.set("X-RateLimit-Remaining",String(result.remaining));
    response.headers.set("Cache-Control","no-store");
    response.headers.set("X-Content-Type-Options","nosniff");
    return response;
  }
  const response=NextResponse.next();
  response.headers.set("X-Frame-Options","DENY");
  response.headers.set("X-Content-Type-Options","nosniff");
  response.headers.set("Referrer-Policy","no-referrer");
  response.headers.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
  if(path==="/admin"||path==="/account") response.headers.set("Cache-Control","private, no-store");
  return response;
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]};
