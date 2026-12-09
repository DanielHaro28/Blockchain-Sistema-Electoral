import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MerkleTree,
  deriveVoterHash,
  normalizeDocumentId,
} from "./index";

interface SharedVectorVoter {
  documentId: string;
  voterHash: string;
  merkleProof: string[];
}

interface SharedVectorCase {
  name: string;
  description: string;
  electionSalt: string;
  merkleRoot: string;
  voters: SharedVectorVoter[];
}

interface SharedVectorsFile {
  specVersion: string;
  hashAlgorithm: string;
  pairOrdering: string;
  oddNodeRule: string;
  cases: SharedVectorCase[];
}

const SHARED_VECTORS_PATH = path.resolve(
  __dirname,
  "../../../../packages/shared/merkle-vectors.json"
);

const sharedVectors: SharedVectorsFile = JSON.parse(
  fs.readFileSync(SHARED_VECTORS_PATH, "utf8")
);

describe("MerkleTree engine (SHA-256, lexicographic-min-max, promote)", () => {
  it("matches all shared test vectors in packages/shared/merkle-vectors.json", () => {
    expect(sharedVectors.hashAlgorithm).toBe("SHA-256");
    expect(sharedVectors.pairOrdering).toBe("lexicographic-min-max");
    expect(sharedVectors.oddNodeRule).toBe("promote");

    for (const testCase of sharedVectors.cases) {
      const documentIds = testCase.voters.map((v) => v.documentId);
      const tree = MerkleTree.fromDocumentIds(documentIds, testCase.electionSalt);

      expect(tree.getRootHex()).toBe(testCase.merkleRoot);
      expect(tree.getLeafCount()).toBe(testCase.voters.length);

      for (const expectedVoter of testCase.voters) {
        const result = tree.getProofForDocumentId(
          expectedVoter.documentId,
          testCase.electionSalt
        );

        expect(result.voterHashHex).toBe(expectedVoter.voterHash);
        expect(result.merkleRootHex).toBe(testCase.merkleRoot);
        expect(result.proofHex).toEqual(expectedVoter.merkleProof);

        const isValid = MerkleTree.verifyProof(
          result.voterHash,
          result.proof,
          result.merkleRoot
        );
        expect(isValid).toBe(true);
      }
    }
  });

  it("normalizes document IDs with spaces and hyphens before hashing", () => {
    const salt = "demo-election-2026-salt";
    const clean = deriveVoterHash("0912345678", salt);
    const formatted = deriveVoterHash("  0912-345 678  ", salt);
    expect(normalizeDocumentId("  0912-345 678  ")).toBe("0912345678");
    expect(formatted.equals(clean)).toBe(true);
  });

  it("rejects tampered leaves, tampered proofs, and wrong roots", () => {
    const testCase = sharedVectors.cases[0];
    const tree = MerkleTree.fromDocumentIds(
      testCase.voters.map((v) => v.documentId),
      testCase.electionSalt
    );

    const { voterHash, proof, merkleRoot } = tree.getProofForDocumentId(
      testCase.voters[0].documentId,
      testCase.electionSalt
    );

    // Tamper leaf
    const tamperedLeaf = Buffer.from(voterHash);
    tamperedLeaf[0] ^= 0xff;
    expect(MerkleTree.verifyProof(tamperedLeaf, proof, merkleRoot)).toBe(false);

    // Tamper proof sibling
    const tamperedProof = proof.map((node) => Buffer.from(node));
    tamperedProof[0][0] ^= 0x01;
    expect(MerkleTree.verifyProof(voterHash, tamperedProof, merkleRoot)).toBe(
      false
    );

    // Wrong root
    const wrongRoot = Buffer.from(merkleRoot);
    wrongRoot[31] ^= 0xaa;
    expect(MerkleTree.verifyProof(voterHash, proof, wrongRoot)).toBe(false);
  });

  it("throws on empty leaf list or unknown voter", () => {
    expect(() => new MerkleTree([])).toThrow(/0 leaves/i);

    const tree = MerkleTree.fromDocumentIds(["0912345678"], "salt");
    expect(() => tree.getProofForDocumentId("0999999999", "salt")).toThrow(
      /not found/i
    );
  });

  it("handles a 25-voter odd registry and verifies every member proof", () => {
    const docs = Array.from({ length: 25 }, (_, i) =>
      `095000${String(i + 1).padStart(4, "0")}`
    );
    const salt = "demo-election-2026-salt";
    const tree = MerkleTree.fromDocumentIds(docs, salt);
    const root = tree.getRoot();

    for (const doc of docs) {
      const { voterHash, proof } = tree.getProofForDocumentId(doc, salt);
      expect(MerkleTree.verifyProof(voterHash, proof, root)).toBe(true);
    }
  });
});
