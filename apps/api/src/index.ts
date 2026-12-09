import { createApp } from "./app";
import { loadConfig } from "./config";
import { runMigrations } from "./db/migrate";
import { closePool } from "./db/pool";

async function main(): Promise<void> {
  const config = loadConfig();

  if (process.env.AUTO_MIGRATE === "true") {
    const applied = await runMigrations();
    if (applied.length > 0) {
      console.log(`Auto-applied migrations: ${applied.join(", ")}`);
    }
  }

  const app = createApp({ config });
  const server = app.listen(config.port, () => {
    console.log(`Electoral API listening on http://0.0.0.0:${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error("Failed to start Electoral API:", err);
  process.exit(1);
});
