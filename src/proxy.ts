import { NextResponse, type NextRequest } from "next/server";
import { localMode, validLocalAuthorization } from "./lib/access";

export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const path = request.nextUrl.pathname;
  if (path === "/") return NextResponse.redirect(new URL(localMode() ? "/workspace" : "/demo", request.url));
  if (path === "/demo") return NextResponse.next();
  if (path !== "/workspace" || !localMode()) return new NextResponse(null, { status: 404 });
  if (validLocalAuthorization(request.headers.get("authorization"), process.env["DECISIONHARBOR_LOCAL_PASSWORD"])) return NextResponse.next();
  return new NextResponse("Authentication required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="DecisionHarbor"', "Cache-Control": "no-store" } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
