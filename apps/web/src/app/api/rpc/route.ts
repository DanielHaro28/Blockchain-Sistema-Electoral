import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const UPSTREAM_RPC_URL =
  process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";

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
  "getProgramAccounts",
]);

function isValidJsonRpcItem(item: unknown): item is { jsonrpc: "2.0"; method: string } {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return false;
  }
  const record = item as Record<string, unknown>;
  return record.jsonrpc === "2.0" && typeof record.method === "string";
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const items = Array.isArray(body) ? body : [body];
  if (items.length === 0 || items.length > 20 || !items.every(isValidJsonRpcItem)) {
    return NextResponse.json(
      { error: "Invalid JSON-RPC 2.0 request" },
      { status: 400 }
    );
  }

  for (const item of items) {
    if (!ALLOWED_METHODS.has(item.method)) {
      return NextResponse.json(
        { error: "RPC method not allowed" },
        { status: 403 }
      );
    }
  }

  try {
    const upstreamRes = await fetch(UPSTREAM_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const text = await upstreamRes.text();
    return new NextResponse(text, {
      status: upstreamRes.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return NextResponse.json(
      { error: "Upstream RPC error" },
      { status: 502 }
    );
  }
}
