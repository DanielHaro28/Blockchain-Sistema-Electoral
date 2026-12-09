import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const UPSTREAM_RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";

const MAX_BODY_BYTES = 64 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

const ALLOWED_METHODS = new Set([
  "getAccountInfo",
  "getMultipleAccounts",
  "getLatestBlockhash",
  "getRecentBlockhash",
  "getBalance",
  "getSignatureStatuses",
  "getTransaction",
  "getSlot",
  "getBlockHeight",
  "getEpochInfo",
  "getMinimumBalanceForRentExemption",
  "simulateTransaction",
  "sendTransaction",
  "getFeeForMessage",
  "getVersion",
  "getHealth",
  "isBlockhashValid",
]);

function jsonError(error: string, status: number): NextResponse {
  return NextResponse.json({ error }, { status, headers: JSON_HEADERS });
}

function isSameOriginRequest(request: NextRequest): boolean {
  const expectedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (!expectedHost) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === expectedHost;
    } catch {
      return false;
    }
  }

  if (request.headers.get("sec-fetch-site") === "same-origin") {
    return true;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === expectedHost;
    } catch {
      return false;
    }
  }

  return false;
}

function isValidJsonRpcItem(item: unknown): item is { jsonrpc: "2.0"; method: string } {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return false;
  }
  const record = item as Record<string, unknown>;
  return record.jsonrpc === "2.0" && typeof record.method === "string";
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return jsonError("Forbidden origin", 403);
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError("Unsupported Content-Type", 415);
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return jsonError("Payload too large", 413);
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonError("Invalid request body", 400);
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return jsonError("Payload too large", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const items = Array.isArray(body) ? body : [body];
  if (items.length === 0 || items.length > 20 || !items.every(isValidJsonRpcItem)) {
    return jsonError("Invalid JSON-RPC 2.0 request", 400);
  }

  for (const item of items) {
    if (!ALLOWED_METHODS.has(item.method)) {
      return jsonError("RPC method not allowed", 403);
    }
  }

  try {
    const upstreamRes = await fetch(UPSTREAM_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rawBody,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const text = await upstreamRes.text();
    return new NextResponse(text, {
      status: upstreamRes.status,
      headers: JSON_HEADERS,
    });
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      return jsonError("Upstream RPC timeout", 504);
    }
    return jsonError("Upstream RPC error", 502);
  }
}
