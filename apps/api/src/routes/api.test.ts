import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app";
import * as poolModule from "../db/pool";
import {
  CastVoteParams,
  RelayerError,
  VoteRelayer,
} from "../relayer/solana";

vi.mock("../db/pool", () => ({
  query: vi.fn(),
  getPool: vi.fn(),
  closePool: vi.fn(),
}));

const mockedQuery = vi.mocked(poolModule.query);

const TEST_CONFIG = {
  port: 3001,
  databaseUrl: "postgresql://test:test@localhost:5432/test",
  solanaRpcUrl: "https://api.devnet.solana.com",
  programId: "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS",
  feePayerSecretKey: "[]",
  electionHashSalt: "demo-election-2026-salt",
  jwtSessionSecret: "test-jwt-secret-123456",
  corsOrigin: "*",
};

describe("Electoral API REST routes", () => {
  let mockRelayer: VoteRelayer;
  let capturedCastVote: CastVoteParams | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    capturedCastVote = null;
    mockRelayer = {
      castVote: vi.fn(async (params: CastVoteParams) => {
        capturedCastVote = params;
        return {
          txHash: "5MockTxHashSolanaDevnet1234567890",
          explorerUrl:
            "https://explorer.solana.com/tx/5MockTxHashSolanaDevnet1234567890?cluster=devnet",
          votedAt: "2026-12-09T00:00:00.000Z",
        };
      }),
      checkHealth: vi.fn(async () => ({
        rpcOk: true,
        feePayerBalanceSol: 2.5,
        feePayerPubkey: "6A8TG4n7RNChmTaD3Qrma4zteuYmZ4yTTh5BJZmGQ9Zo",
      })),
    };
  });

  it("GET /health reports dbOk, rpcOk and feePayerBalanceSol", async () => {
    mockedQuery.mockResolvedValueOnce({ rows: [{ "?column?": 1 }], rowCount: 1 } as never);

    const app = createApp({ config: TEST_CONFIG, relayer: mockRelayer });
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      dbOk: true,
      rpcOk: true,
      feePayerBalanceSol: 2.5,
    });
  });

  it("POST /api/elections/:id/merkle-root computes exact root matching shared vectors", async () => {
    // 4 voters from packages/shared/merkle-vectors.json even-4-voters case
    mockedQuery
      .mockResolvedValueOnce({
        rows: [{ id: "1", election_salt: "demo-election-2026-salt" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [
          { document_id: "0912345678" },
          { document_id: "0923456789" },
          { document_id: "0934567890" },
          { document_id: "0945678901" },
        ],
        rowCount: 4,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const app = createApp({ config: TEST_CONFIG, relayer: mockRelayer });
    const res = await request(app).post("/api/elections/1/merkle-root");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      electionId: 1,
      merkleRoot:
        "446ba30b61c0f1a4f106d929cebc92ff3f3dccbeb2e9141272ae3a73bb0ddd67",
      totalVoters: 4,
    });
  });

  it("POST /api/elections/:id/merkle-root auto-provisions demo registry for new election IDs", async () => {
    mockedQuery
      .mockResolvedValueOnce({ rows: [], rowCount: 0 } as never) // election #2 not found yet
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never) // INSERT elections_offchain
      .mockResolvedValueOnce({ rows: [], rowCount: 30 } as never) // batch INSERT voters
      .mockResolvedValueOnce({
        rows: [{ document_id: "0912345678" }, { document_id: "0923456789" }],
        rowCount: 2,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never); // UPDATE merkle_root

    const app = createApp({ config: TEST_CONFIG, relayer: mockRelayer });
    const res = await request(app).post("/api/elections/2/merkle-root");

    expect(res.status).toBe(200);
    expect(res.body.electionId).toBe(2);
    expect(res.body.totalVoters).toBe(2);
    expect(res.body.merkleRoot).toMatch(/^[0-9a-f]{64}$/);
  });

  it("POST /api/auth/verify issues JWT sessionToken for eligible voter and rejects invalid OTP / ineligible citizen", async () => {
    const app = createApp({ config: TEST_CONFIG, relayer: mockRelayer });

    // 1. Happy path
    mockedQuery
      .mockResolvedValueOnce({ rows: [{ id: "1" }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            full_name: "Ana Sofía Morales Vega",
            is_eligible: true,
            otp_code: "123456",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const okRes = await request(app)
      .post("/api/auth/verify")
      .send({ electionId: 1, documentId: "0912-345678", otp: "123456" });

    expect(okRes.status).toBe(200);
    expect(okRes.body.eligible).toBe(true);
    expect(okRes.body.maskedName).toBe("Ana S*** M*** V***");
    expect(typeof okRes.body.sessionToken).toBe("string");

    // 2. Ineligible voter -> 403
    mockedQuery
      .mockResolvedValueOnce({ rows: [{ id: "1" }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 99,
            full_name: "Roberto Fuentes",
            is_eligible: false,
            otp_code: "123456",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const ineligibleRes = await request(app)
      .post("/api/auth/verify")
      .send({ electionId: 1, documentId: "0990000001", otp: "123456" });

    expect(ineligibleRes.status).toBe(403);
    expect(ineligibleRes.body.code).toBe("VoterNotEligible");

    // 3. Invalid OTP -> 401
    mockedQuery
      .mockResolvedValueOnce({ rows: [{ id: "1" }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            full_name: "Ana Sofía Morales Vega",
            is_eligible: true,
            otp_code: "123456",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const badOtpRes = await request(app)
      .post("/api/auth/verify")
      .send({ electionId: 1, documentId: "0912345678", otp: "000000" });

    expect(badOtpRes.status).toBe(401);
    expect(badOtpRes.body.code).toBe("InvalidOtp");
  });

  it("POST /api/vote/relay derives voter_hash + merkle_proof on server and relays vote", async () => {
    const app = createApp({ config: TEST_CONFIG, relayer: mockRelayer });

    // First authenticate to obtain a real signed sessionToken
    mockedQuery
      .mockResolvedValueOnce({ rows: [{ id: "1" }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            full_name: "Ana Sofía Morales Vega",
            is_eligible: true,
            otp_code: "123456",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const authRes = await request(app)
      .post("/api/auth/verify")
      .send({ electionId: 1, documentId: "0912345678", otp: "123456" });

    const { sessionToken } = authRes.body;

    // Now relay vote
    mockedQuery
      .mockResolvedValueOnce({
        rows: [{ election_salt: "demo-election-2026-salt" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [
          { document_id: "0912345678" },
          { document_id: "0923456789" },
          { document_id: "0934567890" },
          { document_id: "0945678901" },
        ],
        rowCount: 4,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const voteRes = await request(app)
      .post("/api/vote/relay")
      .send({ electionId: 1, candidateId: 0, sessionToken });

    expect(voteRes.status).toBe(200);
    expect(voteRes.body.txHash).toBe("5MockTxHashSolanaDevnet1234567890");
    expect(voteRes.body.explorerUrl).toContain("?cluster=devnet");

    // Verify server derived exact voter_hash and 2-node merkle_proof from shared vector
    expect(capturedCastVote).not.toBeNull();
    expect(capturedCastVote!.voterHash.toString("hex")).toBe(
      "e0acef3f22582339b56421ef9e1878367db200c57e377ec4c60104db5d830b5b"
    );
    expect(capturedCastVote!.merkleProof.map((b) => b.toString("hex"))).toEqual([
      "d5a464a03f9ac88c412de9472b86944a711801312de94a9896dff404adfc0365",
      "175fd6daffe11eb283aa3d41305b7ce03f1dbc136b754fd7e6e10af7032881fe",
    ]);
  });

  it("POST /api/vote/relay returns 409 AlreadyVoted when relayer detects duplicate vote", async () => {
    mockRelayer.castVote = vi.fn(async () => {
      throw new RelayerError("AlreadyVoted", "Ya votó", 409);
    });

    const app = createApp({ config: TEST_CONFIG, relayer: mockRelayer });

    mockedQuery
      .mockResolvedValueOnce({ rows: [{ id: "1" }], rowCount: 1 } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            full_name: "Ana Sofía Morales Vega",
            is_eligible: true,
            otp_code: "123456",
          },
        ],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const authRes = await request(app)
      .post("/api/auth/verify")
      .send({ electionId: 1, documentId: "0912345678", otp: "123456" });

    mockedQuery
      .mockResolvedValueOnce({
        rows: [{ election_salt: "demo-election-2026-salt" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({
        rows: [{ document_id: "0912345678" }],
        rowCount: 1,
      } as never)
      .mockResolvedValueOnce({ rows: [], rowCount: 1 } as never);

    const voteRes = await request(app)
      .post("/api/vote/relay")
      .send({ electionId: 1, candidateId: 0, sessionToken: authRes.body.sessionToken });

    expect(voteRes.status).toBe(409);
    expect(voteRes.body.code).toBe("AlreadyVoted");
  });
});
