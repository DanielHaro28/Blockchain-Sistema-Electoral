import { Request, Response, Router } from "express";
import { query } from "../db/pool";
import { VoteRelayer } from "../relayer/solana";

export function createHealthRouter(relayer: VoteRelayer): Router {
  const router = Router();

  router.get("/", async (_req: Request, res: Response) => {
    let dbOk = false;
    try {
      await query("SELECT 1");
      dbOk = true;
    } catch {
      dbOk = false;
    }

    const relayerHealth = await relayer.checkHealth();
    const ok = dbOk && relayerHealth.rpcOk;

    res.status(ok ? 200 : 503).json({
      status: ok ? "ok" : "degraded",
      dbOk,
      rpcOk: relayerHealth.rpcOk,
      feePayerBalanceSol: relayerHealth.feePayerBalanceSol,
    });
  });

  return router;
}
