import { createHash } from "node:crypto";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import bs58 from "bs58";

export const ELECTION_SEED = Buffer.from("election");
export const CANDIDATE_SEED = Buffer.from("candidate");
export const VOTE_RECEIPT_SEED = Buffer.from("vote");

/**
 * Anchor 8-byte instruction discriminator: SHA256("global:cast_vote")[0..8]
 */
export const CAST_VOTE_DISCRIMINATOR = createHash("sha256")
  .update("global:cast_vote")
  .digest()
  .subarray(0, 8);

export class RelayerError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "RelayerError";
  }
}

export interface CastVoteParams {
  electionId: number;
  candidateId: number;
  voterHash: Buffer;
  merkleProof: Buffer[];
}

export interface CastVoteResult {
  txHash: string;
  explorerUrl: string;
  votedAt: string;
}

export interface RelayerHealth {
  rpcOk: boolean;
  feePayerBalanceSol: number | null;
  feePayerPubkey: string | null;
}

export interface VoteRelayer {
  castVote(params: CastVoteParams): Promise<CastVoteResult>;
  checkHealth(): Promise<RelayerHealth>;
}

/**
 * Parses FEE_PAYER_SECRET_KEY in either JSON byte-array format (`[12,34,...]`)
 * or Base58 string format.
 */
export function parseFeePayerKeypair(raw: string): Keypair {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "[]") {
    throw new RelayerError(
      "FeePayerNotConfigured",
      "FEE_PAYER_SECRET_KEY is not configured",
      503
    );
  }

  let secretBytes: Uint8Array;
  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as number[];
    if (!Array.isArray(parsed) || parsed.length !== 64) {
      throw new RelayerError(
        "FeePayerInvalidKey",
        "FEE_PAYER_SECRET_KEY JSON array must contain 64 bytes",
        500
      );
    }
    secretBytes = Uint8Array.from(parsed);
  } else {
    secretBytes = bs58.decode(trimmed);
    if (secretBytes.length !== 64) {
      throw new RelayerError(
        "FeePayerInvalidKey",
        "FEE_PAYER_SECRET_KEY Base58 key must decode to 64 bytes",
        500
      );
    }
  }

  return Keypair.fromSecretKey(secretBytes);
}

export function u64ToLeBuffer(value: number | bigint): Buffer {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(value), 0);
  return buf;
}

export function deriveElectionPda(
  programId: PublicKey,
  electionId: number
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [ELECTION_SEED, u64ToLeBuffer(electionId)],
    programId
  );
}

export function deriveCandidatePda(
  programId: PublicKey,
  electionId: number,
  candidateId: number
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [CANDIDATE_SEED, u64ToLeBuffer(electionId), Buffer.from([candidateId])],
    programId
  );
}

export function deriveVoteReceiptPda(
  programId: PublicKey,
  electionId: number,
  voterHash: Buffer
): [PublicKey, number] {
  if (voterHash.length !== 32) {
    throw new Error("voterHash must be 32 bytes");
  }
  return PublicKey.findProgramAddressSync(
    [VOTE_RECEIPT_SEED, u64ToLeBuffer(electionId), voterHash],
    programId
  );
}

/**
 * Encodes Anchor `cast_vote(election_id: u64, candidate_id: u8, voter_hash: [u8; 32], merkle_proof: Vec<[u8; 32]>)`
 */
export function encodeCastVoteData(params: CastVoteParams): Buffer {
  const { electionId, candidateId, voterHash, merkleProof } = params;
  if (voterHash.length !== 32) {
    throw new Error("voterHash must be 32 bytes");
  }
  if (!Number.isInteger(candidateId) || candidateId < 0 || candidateId > 255) {
    throw new Error("candidateId must be an integer between 0 and 255");
  }
  for (const node of merkleProof) {
    if (node.length !== 32) {
      throw new Error("Every merkleProof sibling must be 32 bytes");
    }
  }

  const proofLenBuf = Buffer.alloc(4);
  proofLenBuf.writeUInt32LE(merkleProof.length, 0);

  return Buffer.concat([
    CAST_VOTE_DISCRIMINATOR,
    u64ToLeBuffer(electionId),
    Buffer.from([candidateId]),
    voterHash,
    proofLenBuf,
    ...merkleProof,
  ]);
}

/**
 * Builds the `cast_vote` TransactionInstruction strictly targeting the configured PROGRAM_ID.
 * Never accepts pre-built or opaque transactions from clients.
 */
export function buildCastVoteInstruction(
  programId: PublicKey,
  feePayer: PublicKey,
  params: CastVoteParams
): {
  instruction: TransactionInstruction;
  electionPda: PublicKey;
  candidatePda: PublicKey;
  voteReceiptPda: PublicKey;
} {
  const [electionPda] = deriveElectionPda(programId, params.electionId);
  const [candidatePda] = deriveCandidatePda(
    programId,
    params.electionId,
    params.candidateId
  );
  const [voteReceiptPda] = deriveVoteReceiptPda(
    programId,
    params.electionId,
    params.voterHash
  );

  const instruction = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: feePayer, isSigner: true, isWritable: true },
      { pubkey: electionPda, isSigner: false, isWritable: true },
      { pubkey: candidatePda, isSigner: false, isWritable: true },
      { pubkey: voteReceiptPda, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: encodeCastVoteData(params),
  });

  return { instruction, electionPda, candidatePda, voteReceiptPda };
}

export function buildExplorerUrl(txHash: string, rpcUrl: string): string {
  if (rpcUrl.includes("localhost") || rpcUrl.includes("127.0.0.1")) {
    return `https://explorer.solana.com/tx/${txHash}?cluster=custom&customUrl=${encodeURIComponent(rpcUrl)}`;
  }
  if (rpcUrl.includes("testnet")) {
    return `https://explorer.solana.com/tx/${txHash}?cluster=testnet`;
  }
  return `https://explorer.solana.com/tx/${txHash}?cluster=devnet`;
}

export function mapSolanaError(err: unknown): RelayerError {
  if (err instanceof RelayerError) {
    return err;
  }

  const rawMsg = err instanceof Error ? err.message : String(err);
  const logs =
    typeof err === "object" &&
    err !== null &&
    "logs" in err &&
    Array.isArray((err as { logs?: unknown[] }).logs)
      ? (err as { logs: string[] }).logs.join(" ")
      : "";
  const combined = `${rawMsg} ${logs}`;

  if (
    combined.includes("AlreadyVoted") ||
    combined.includes("already in use") ||
    combined.includes("custom program error: 0x0")
  ) {
    return new RelayerError(
      "AlreadyVoted",
      "Este ciudadano ya emitió su voto en esta elección.",
      409
    );
  }
  if (combined.includes("ElectionNotActive")) {
    return new RelayerError(
      "ElectionNotActive",
      "La elección no se encuentra activa o está fuera del horario permitido.",
      400
    );
  }
  if (combined.includes("InvalidMerkleProof")) {
    return new RelayerError(
      "InvalidMerkleProof",
      "La prueba de inclusión en el padrón oficial es inválida.",
      400
    );
  }
  if (combined.includes("AccountNotInitialized")) {
    return new RelayerError(
      "ElectionOrCandidateNotFound",
      "La elección o el candidato seleccionado no existe en la blockchain.",
      404
    );
  }

  return new RelayerError(
    "RelayTransactionFailed",
    `No se pudo registrar el voto en Solana: ${rawMsg}`,
    502
  );
}

export class SolanaRelayer implements VoteRelayer {
  private readonly connection: Connection;
  private readonly programId: PublicKey;
  private readonly feePayerSecretKey: string;
  private readonly rpcUrl: string;
  private cachedKeypair: Keypair | null = null;

  constructor(opts: {
    rpcUrl: string;
    programId: string;
    feePayerSecretKey: string;
  }) {
    this.rpcUrl = opts.rpcUrl;
    this.connection = new Connection(opts.rpcUrl, "confirmed");
    this.programId = new PublicKey(opts.programId);
    this.feePayerSecretKey = opts.feePayerSecretKey;
  }

  private getKeypair(): Keypair {
    if (!this.cachedKeypair) {
      this.cachedKeypair = parseFeePayerKeypair(this.feePayerSecretKey);
    }
    return this.cachedKeypair;
  }

  async castVote(params: CastVoteParams): Promise<CastVoteResult> {
    const feePayer = this.getKeypair();
    const { instruction, voteReceiptPda } = buildCastVoteInstruction(
      this.programId,
      feePayer.publicKey,
      params
    );

    // Pre-flight check: if VoteReceipt PDA already exists, fail fast with AlreadyVoted (409)
    const existingReceipt = await this.connection.getAccountInfo(voteReceiptPda);
    if (existingReceipt !== null) {
      throw new RelayerError(
        "AlreadyVoted",
        "Este ciudadano ya emitió su voto en esta elección.",
        409
      );
    }

    try {
      const tx = new Transaction().add(instruction);
      const txHash = await sendAndConfirmTransaction(
        this.connection,
        tx,
        [feePayer],
        { commitment: "confirmed" }
      );

      return {
        txHash,
        explorerUrl: buildExplorerUrl(txHash, this.rpcUrl),
        votedAt: new Date().toISOString(),
      };
    } catch (err) {
      throw mapSolanaError(err);
    }
  }

  async checkHealth(): Promise<RelayerHealth> {
    let feePayer: Keypair | null = null;
    try {
      feePayer = this.getKeypair();
    } catch {
      feePayer = null;
    }

    try {
      await this.connection.getVersion();
      let balanceSol: number | null = null;
      if (feePayer) {
        const lamports = await this.connection.getBalance(feePayer.publicKey);
        balanceSol = Number((lamports / LAMPORTS_PER_SOL).toFixed(6));
      }
      return {
        rpcOk: true,
        feePayerBalanceSol: balanceSol,
        feePayerPubkey: feePayer ? feePayer.publicKey.toBase58() : null,
      };
    } catch {
      return {
        rpcOk: false,
        feePayerBalanceSol: null,
        feePayerPubkey: feePayer ? feePayer.publicKey.toBase58() : null,
      };
    }
  }
}
