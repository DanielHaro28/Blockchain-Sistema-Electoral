import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../.env") });

export interface AppConfig {
  port: number;
  databaseUrl: string;
  solanaRpcUrl: string;
  programId: string;
  feePayerSecretKey: string;
  electionHashSalt: string;
  jwtSessionSecret: string;
  corsOrigin: string;
}

export function loadConfig(): AppConfig {
  return {
    port: Number(process.env.PORT || 3001),
    databaseUrl:
      process.env.DATABASE_URL ||
      "postgresql://electoral:electoral_dev@localhost:5432/electoral_db",
    solanaRpcUrl:
      process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com",
    programId:
      process.env.PROGRAM_ID ||
      "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS",
    feePayerSecretKey: process.env.FEE_PAYER_SECRET_KEY || "[]",
    electionHashSalt:
      process.env.ELECTION_HASH_SALT || "demo-election-2026-salt",
    jwtSessionSecret:
      process.env.JWT_SESSION_SECRET || "dev-jwt-secret-change-me",
    corsOrigin: process.env.CORS_ORIGIN || "*",
  };
}
