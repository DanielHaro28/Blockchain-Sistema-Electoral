import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
import { Connection, PublicKey } from "@solana/web3.js";
import idl from "../../../../packages/shared/idl/electoral_system.json";

export const SOLANA_NETWORK =
  process.env.NEXT_PUBLIC_SOLANA_NETWORK || "devnet";

export function getRpcEndpoint(): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/api/rpc`;
  }
  return "http://127.0.0.1:3000/api/rpc";
}

export const SOLANA_WS_ENDPOINT = "wss://api.devnet.solana.com";

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID ||
    "5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ"
);

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export const DEMO_MERKLE_ROOT_4_VOTERS =
  "446ba30b61c0f1a4f106d929cebc92ff3f3dccbeb2e9141272ae3a73bb0ddd67";

const MULTISIG_SEED = Buffer.from("multisig");
const PROPOSAL_SEED = Buffer.from("proposal");
const ELECTION_SEED = Buffer.from("election");
const CANDIDATE_SEED = Buffer.from("candidate");

export function getMultisigPda(): PublicKey {
  return PublicKey.findProgramAddressSync([MULTISIG_SEED], PROGRAM_ID)[0];
}

export function getProposalPda(proposalId: number | BN): PublicKey {
  const idLe = new BN(proposalId).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [PROPOSAL_SEED, idLe],
    PROGRAM_ID
  )[0];
}

export function getElectionPda(electionId: number | BN): PublicKey {
  const idLe = new BN(electionId).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [ELECTION_SEED, idLe],
    PROGRAM_ID
  )[0];
}

export function getCandidatePda(
  electionId: number | BN,
  candidateId: number
): PublicKey {
  const idLe = new BN(electionId).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [CANDIDATE_SEED, idLe, Buffer.from([candidateId])],
    PROGRAM_ID
  )[0];
}

export function getReadonlyProgram(connection: Connection): any {
  return new Program(idl as any, { connection });
}

export function getWalletProgram(
  connection: Connection,
  wallet: AnchorWallet
): any {
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
  return new Program(idl as any, provider);
}

export function explorerAddressUrl(address: string | PublicKey): string {
  const addr = typeof address === "string" ? address : address.toBase58();
  return `https://explorer.solana.com/address/${addr}?cluster=${SOLANA_NETWORK}`;
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=${SOLANA_NETWORK}`;
}

export function shortPubkey(address: string | PublicKey, chars = 4): string {
  const s = typeof address === "string" ? address : address.toBase58();
  if (s.length <= chars * 2 + 3) return s;
  return `${s.slice(0, chars)}...${s.slice(-chars)}`;
}

export function hexToBytes32(hex: string): number[] {
  const clean = hex.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{64}$/.test(clean)) {
    throw new Error(
      "El Merkle Root debe ser una cadena hexadecimal de 64 caracteres (32 bytes)."
    );
  }
  const bytes: number[] = [];
  for (let i = 0; i < 64; i += 2) {
    bytes.push(parseInt(clean.slice(i, i + 2), 16));
  }
  return bytes;
}

export function bytesToHex(bytes: number[] | Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export type ProposalStatusLabel =
  | "Pending"
  | "Approved"
  | "Executed"
  | "Expired";

export function parseProposalStatus(statusObj: Record<string, unknown>): ProposalStatusLabel {
  if ("pending" in statusObj) return "Pending";
  if ("approved" in statusObj) return "Approved";
  if ("executed" in statusObj) return "Executed";
  return "Expired";
}

export type ProposalActionLabel =
  | "CreateAndOpenElection"
  | "FinalizeElection"
  | "PauseElection"
  | "UpdateMembers";

export function parseProposalAction(actionObj: Record<string, unknown>): ProposalActionLabel {
  if ("createAndOpenElection" in actionObj) return "CreateAndOpenElection";
  if ("finalizeElection" in actionObj) return "FinalizeElection";
  if ("pauseElection" in actionObj) return "PauseElection";
  return "UpdateMembers";
}

export type ElectionStatusLabel = "Active" | "Paused" | "Finalized";

export function parseElectionStatus(statusObj: Record<string, unknown>): ElectionStatusLabel {
  if ("active" in statusObj) return "Active";
  if ("paused" in statusObj) return "Paused";
  return "Finalized";
}

const ERROR_MESSAGES: Array<[string, string]> = [
  [
    "UnauthorizedSigner",
    "Firma rechazada on-chain (UnauthorizedSigner): tu wallet no pertenece al Consejo Multifirma.",
  ],
  [
    "InvalidOrDuplicateApproval",
    "Aprobación inválida o duplicada (InvalidOrDuplicateApproval): ya firmaste esta propuesta.",
  ],
  [
    "ProposalExpired",
    "La propuesta expiró (ProposalExpired): la fecha límite ya pasó.",
  ],
  [
    "ProposalNotPending",
    "La propuesta ya no está en estado Pending (ProposalNotPending).",
  ],
  [
    "ProposalNotApproved",
    "La propuesta aún no alcanza el umbral de firmas requerido (ProposalNotApproved).",
  ],
  [
    "ElectionNotActive",
    "La elección no está activa o se encuentra fuera de su horario oficial (ElectionNotActive).",
  ],
  [
    "InvalidMerkleProof",
    "Prueba Merkle inválida (InvalidMerkleProof).",
  ],
  [
    "AlreadyVoted",
    "El votante ya emitió su voto en esta elección (AlreadyVoted).",
  ],
  [
    "InvalidProposalParams",
    "Parámetros de propuesta inválidos (revisa título, fechas, candidatos o ID).",
  ],
];

export function formatAnchorError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  for (const [code, msg] of ERROR_MESSAGES) {
    if (raw.includes(code)) return msg;
  }
  if (raw.includes("User rejected")) {
    return "Transacción cancelada por el usuario en la wallet.";
  }
  if (raw.includes("already in use")) {
    return "La cuenta PDA ya existe en Solana (verifica el ID de elección).";
  }
  if (raw.includes("429") || raw.includes("Too many requests")) {
    return "Límite de peticiones del RPC público de Devnet (429). Espera unos segundos y presiona Actualizar, o configura SOLANA_RPC_URL con Helius Devnet en apps/web/.env.local.";
  }
  return raw;
}

export interface FetchedAccount<T = any> {
  publicKey: PublicKey;
  account: T;
}

export async function fetchAllProposalsByCount(
  program: any,
  proposalCount: number
): Promise<FetchedAccount[]> {
  if (proposalCount <= 0) return [];
  const pdas = Array.from({ length: proposalCount }, (_, i) => getProposalPda(i));
  const accounts = await program.account.proposal.fetchMultiple(pdas);
  return pdas
    .map((publicKey, idx) =>
      accounts[idx] ? { publicKey, account: accounts[idx] } : null
    )
    .filter((item): item is FetchedAccount => item !== null);
}

export async function fetchElectionsByIds(
  program: any,
  electionIds: number[]
): Promise<FetchedAccount[]> {
  const uniqueIds = Array.from(new Set(electionIds.filter((id) => id > 0)));
  if (uniqueIds.length === 0) return [];
  const pdas = uniqueIds.map((id) => getElectionPda(id));
  const accounts = await program.account.election.fetchMultiple(pdas);
  return pdas
    .map((publicKey, idx) =>
      accounts[idx] ? { publicKey, account: accounts[idx] } : null
    )
    .filter((item): item is FetchedAccount => item !== null);
}

export async function fetchCandidatesForElection(
  program: any,
  electionId: number,
  candidateCount: number
): Promise<FetchedAccount[]> {
  if (candidateCount <= 0) return [];
  const pdas = Array.from({ length: candidateCount }, (_, i) =>
    getCandidatePda(electionId, i)
  );
  const accounts = await program.account.candidate.fetchMultiple(pdas);
  return pdas
    .map((publicKey, idx) =>
      accounts[idx] ? { publicKey, account: accounts[idx] } : null
    )
    .filter((item): item is FetchedAccount => item !== null);
}
