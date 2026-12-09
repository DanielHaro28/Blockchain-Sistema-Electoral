import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import bs58 from "bs58";
import { describe, expect, it } from "vitest";
import {
  CAST_VOTE_DISCRIMINATOR,
  buildCastVoteInstruction,
  buildExplorerUrl,
  deriveCandidatePda,
  deriveElectionPda,
  deriveVoteReceiptPda,
  encodeCastVoteData,
  mapSolanaError,
  parseFeePayerKeypair,
} from "./solana";

describe("Solana Fee Payer Relayer helpers", () => {
  const programId = new PublicKey("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");
  const feePayer = Keypair.generate();

  it("parses FEE_PAYER_SECRET_KEY in both JSON array and Base58 formats", () => {
    const jsonRaw = JSON.stringify(Array.from(feePayer.secretKey));
    const fromJson = parseFeePayerKeypair(jsonRaw);
    expect(fromJson.publicKey.toBase58()).toBe(feePayer.publicKey.toBase58());

    const b58Raw = bs58.encode(feePayer.secretKey);
    const fromB58 = parseFeePayerKeypair(b58Raw);
    expect(fromB58.publicKey.toBase58()).toBe(feePayer.publicKey.toBase58());
  });

  it("encodes cast_vote instruction data matching Anchor Borsh layout", () => {
    const voterHash = Buffer.alloc(32, 0xaa);
    const proof = [Buffer.alloc(32, 0x11), Buffer.alloc(32, 0x22)];

    const data = encodeCastVoteData({
      electionId: 1,
      candidateId: 2,
      voterHash,
      merkleProof: proof,
    });

    // 8 (discriminator) + 8 (u64) + 1 (u8) + 32 (voter_hash) + 4 (vec len) + 64 (2 * 32) = 117 bytes
    expect(data.length).toBe(117);
    expect(data.subarray(0, 8).equals(CAST_VOTE_DISCRIMINATOR)).toBe(true);
    expect(data.readBigUInt64LE(8)).toBe(1n);
    expect(data.readUInt8(16)).toBe(2);
    expect(data.subarray(17, 49).equals(voterHash)).toBe(true);
    expect(data.readUInt32LE(49)).toBe(2);
    expect(data.subarray(53, 85).equals(proof[0])).toBe(true);
    expect(data.subarray(85, 117).equals(proof[1])).toBe(true);
  });

  it("builds cast_vote TransactionInstruction with exact CastVote PDA accounts", () => {
    const voterHash = Buffer.alloc(32, 0xbb);
    const { instruction, electionPda, candidatePda, voteReceiptPda } =
      buildCastVoteInstruction(programId, feePayer.publicKey, {
        electionId: 7,
        candidateId: 1,
        voterHash,
        merkleProof: [],
      });

    expect(instruction.programId.equals(programId)).toBe(true);
    expect(instruction.keys).toHaveLength(5);
    expect(instruction.keys[0]).toEqual({
      pubkey: feePayer.publicKey,
      isSigner: true,
      isWritable: true,
    });
    expect(instruction.keys[1].pubkey.equals(deriveElectionPda(programId, 7)[0])).toBe(true);
    expect(instruction.keys[1].pubkey.equals(electionPda)).toBe(true);
    expect(instruction.keys[2].pubkey.equals(deriveCandidatePda(programId, 7, 1)[0])).toBe(true);
    expect(instruction.keys[2].pubkey.equals(candidatePda)).toBe(true);
    expect(
      instruction.keys[3].pubkey.equals(deriveVoteReceiptPda(programId, 7, voterHash)[0])
    ).toBe(true);
    expect(instruction.keys[3].pubkey.equals(voteReceiptPda)).toBe(true);
    expect(instruction.keys[4].pubkey.equals(SystemProgram.programId)).toBe(true);
  });

  it("maps Anchor and Solana runtime errors to user-friendly RelayerError codes", () => {
    expect(mapSolanaError(new Error("Allocate: account already in use")).code).toBe("AlreadyVoted");
    expect(mapSolanaError(new Error("AnchorError: ElectionNotActive")).code).toBe("ElectionNotActive");
    expect(mapSolanaError(new Error("AnchorError: InvalidMerkleProof")).code).toBe("InvalidMerkleProof");
  });

  it("builds Solana Explorer URLs for Devnet and Localnet", () => {
    expect(buildExplorerUrl("sig123", "https://api.devnet.solana.com")).toBe(
      "https://explorer.solana.com/tx/sig123?cluster=devnet"
    );
    expect(buildExplorerUrl("sig123", "http://127.0.0.1:8899")).toContain(
      "cluster=custom"
    );
  });
});
