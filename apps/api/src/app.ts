import cors from "cors";
import express, { Express } from "express";
import { AppConfig, loadConfig } from "./config";
import { SolanaRelayer, VoteRelayer } from "./relayer/solana";
import { createAuthRouter } from "./routes/auth";
import { createElectionsRouter } from "./routes/elections";
import { createHealthRouter } from "./routes/health";
import { createVoteRouter } from "./routes/vote";

export interface CreateAppOptions {
  config?: AppConfig;
  relayer?: VoteRelayer;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const config = options.config ?? loadConfig();
  const relayer =
    options.relayer ??
    new SolanaRelayer({
      rpcUrl: config.solanaRpcUrl,
      programId: config.programId,
      feePayerSecretKey: config.feePayerSecretKey,
    });

  const app = express();
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: "64kb" }));

  app.use("/health", createHealthRouter(relayer));
  app.use("/api/auth", createAuthRouter(config.jwtSessionSecret));
  app.use("/api/elections", createElectionsRouter());
  app.use(
    "/api/vote",
    createVoteRouter({ jwtSecret: config.jwtSessionSecret, relayer })
  );

  return app;
}
