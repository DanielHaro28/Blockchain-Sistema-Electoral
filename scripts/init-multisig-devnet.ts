import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

const DEFAULT_RPC_URL = "https://api.devnet.solana.com";
const DEFAULT_WALLET_PATH = path.join(os.homedir(), ".config", "solana", "id.json");

function loadKeypair(walletPath: string): Keypair {
  const expanded = walletPath.startsWith("~")
    ? path.join(os.homedir(), walletPath.slice(1))
    : walletPath;
  const raw = JSON.parse(fs.readFileSync(expanded, "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

async function main() {
  const membersRaw = process.env.MULTISIG_MEMBERS?.trim();
  if (!membersRaw) {
    console.error(
      "Error: debes definir MULTISIG_MEMBERS con las direcciones base58 separadas por coma.\n" +
        "Ejemplo:\n" +
        "  MULTISIG_MEMBERS=\"Pubkey1,Pubkey2,Pubkey3\" MULTISIG_THRESHOLD=2 npx ts-node scripts/init-multisig-devnet.ts"
    );
    process.exit(1);
  }

  const members = membersRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((addr) => new PublicKey(addr));

  const threshold = Number(process.env.MULTISIG_THRESHOLD ?? "2");
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > members.length) {
    console.error(
      `Error: MULTISIG_THRESHOLD (${threshold}) debe estar entre 1 y ${members.length}.`
    );
    process.exit(1);
  }

  const rpcUrl = process.env.SOLANA_RPC_URL ?? DEFAULT_RPC_URL;
  const walletPath = process.env.WALLET_PATH ?? DEFAULT_WALLET_PATH;
  const payer = loadKeypair(walletPath);

  const connection = new Connection(rpcUrl, "confirmed");
  const wallet = new anchor.Wallet(payer);
  const provider = new anchor.AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
  anchor.setProvider(provider);

  const idlPath = path.resolve(
    __dirname,
    "../packages/shared/idl/electoral_system.json"
  );
  const idl = JSON.parse(fs.readFileSync(idlPath, "utf8"));
  const program = new Program(idl, provider) as Program<any>;

  const [multisigPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("multisig")],
    program.programId
  );

  console.log(`Cluster RPC: ${rpcUrl}`);
  console.log(`Program ID:  ${program.programId.toBase58()}`);
  console.log(`Multisig PDA: ${multisigPda.toBase58()}`);

  const existing = await program.account.multisigConfig.fetchNullable(multisigPda);
  if (existing) {
    console.log("MultisigConfig ya estaba inicializado en Devnet:");
    console.log(
      "  Miembros:",
      existing.members.map((m: PublicKey) => m.toBase58())
    );
    console.log("  Umbral:", existing.threshold);
    return;
  }

  const txSig = await program.methods
    .initializeMultisig(members, threshold)
    .accounts({
      payer: payer.publicKey,
      multisig: multisigPda,
      systemProgram: SystemProgram.programId,
    })
    .rpc();

  console.log("MultisigConfig inicializado correctamente en Devnet!");
  console.log(`Tx Hash: ${txSig}`);
  console.log(`Explorer: https://explorer.solana.com/tx/${txSig}?cluster=devnet`);
}

main().catch((err) => {
  console.error("Error inicializando MultisigConfig en Devnet:", err);
  process.exit(1);
});
