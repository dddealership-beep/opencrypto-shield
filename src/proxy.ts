import { NextRequest, NextResponse } from "next/server";
import { protectRequest } from "@/lib/api-protection";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (path.startsWith("/api/")) {
    const length = Number(
      request.headers.get("content-length") || "0"
    );

    if (length > 300000) {
      return NextResponse.json(
        { error: "Request too large" },
        { status: 413 }
      );
    }

    const trustedProxy =
      process.env.TRUST_PROXY_HEADERS === "true";

    const ip = trustedProxy
      ? request.headers.get("x-forwarded-for")
          ?.split(",")[0]?.trim() || "shared"
      : "shared";

    const result = protectRequest(ip);

    if (!result.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        {
          status: 429,
          headers: {
            "Retry-After": String(result.retryAfter)
          }
        }
      );
    }

    const response = NextResponse.next();

    response.headers.set(
      "X-RateLimit-Remaining",
      String(result.remaining)
    );

    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Content-Type-Options", "nosniff");

    return response;
  }

  const response = NextResponse.next();

  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)"
  ]
};
