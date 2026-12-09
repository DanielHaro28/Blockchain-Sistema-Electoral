import { createHash } from "node:crypto";

/**
 * Normalizes a citizen document ID by trimming whitespace and removing
 * spaces and hyphens so voter hashes are consistent across UI and backend.
 */
export function normalizeDocumentId(documentId: string): string {
  return documentId.trim().replace(/[\s-]+/g, "");
}

export function sha256(data: Buffer): Buffer {
  return createHash("sha256").update(data).digest();
}

/**
 * Spec (packages/shared/README.md):
 *   voter_hash = SHA256(utf8(documentId + ":" + electionSalt))
 */
export function deriveVoterHash(documentId: string, electionSalt: string): Buffer {
  const normalized = normalizeDocumentId(documentId);
  if (!normalized) {
    throw new Error("documentId cannot be empty");
  }
  return sha256(Buffer.from(`${normalized}:${electionSalt}`, "utf8"));
}

/**
 * Spec (packages/shared/README.md):
 *   parent = SHA256(min(a, b) || max(a, b)) using lexicographic byte comparison.
 */
export function hashPair(a: Buffer, b: Buffer): Buffer {
  if (a.length !== 32 || b.length !== 32) {
    throw new Error("Merkle nodes must be 32 bytes");
  }
  const ordered =
    Buffer.compare(a, b) <= 0 ? Buffer.concat([a, b]) : Buffer.concat([b, a]);
  return sha256(ordered);
}

export interface VoterProofResult {
  voterHash: Buffer;
  voterHashHex: string;
  merkleRoot: Buffer;
  merkleRootHex: string;
  proof: Buffer[];
  proofHex: string[];
}

/**
 * SHA-256 Merkle Tree matching the shared specification:
 * - Pair ordering: lexicographic min/max
 * - Odd node rule: promote unpaired tail node unchanged
 */
export class MerkleTree {
  private readonly levels: Buffer[][];
  private readonly leafIndexByHex: Map<string, number>;

  constructor(leaves: Buffer[]) {
    if (leaves.length === 0) {
      throw new Error("Cannot build Merkle tree with 0 leaves");
    }

    const copiedLeaves = leaves.map((leaf, i) => {
      if (leaf.length !== 32) {
        throw new Error(`Leaf at index ${i} must be 32 bytes`);
      }
      return Buffer.from(leaf);
    });

    this.leafIndexByHex = new Map();
    copiedLeaves.forEach((leaf, index) => {
      const hex = leaf.toString("hex");
      if (!this.leafIndexByHex.has(hex)) {
        this.leafIndexByHex.set(hex, index);
      }
    });

    const levels: Buffer[][] = [copiedLeaves];
    let current: Buffer[] = copiedLeaves;

    while (current.length > 1) {
      const next: Buffer[] = [];
      for (let i = 0; i < current.length; i += 2) {
        if (i + 1 < current.length) {
          next.push(hashPair(current[i], current[i + 1]));
        } else {
          // Odd node rule: promote unpaired tail node unchanged
          next.push(current[i]);
        }
      }
      levels.push(next);
      current = next;
    }

    this.levels = levels;
  }

  static fromDocumentIds(documentIds: string[], electionSalt: string): MerkleTree {
    const leaves = documentIds.map((docId) => deriveVoterHash(docId, electionSalt));
    return new MerkleTree(leaves);
  }

  getLeafCount(): number {
    return this.levels[0].length;
  }

  getRoot(): Buffer {
    const topLevel = this.levels[this.levels.length - 1];
    return Buffer.from(topLevel[0]);
  }

  getRootHex(): string {
    return this.getRoot().toString("hex");
  }

  getProofByIndex(leafIndex: number): Buffer[] {
    if (leafIndex < 0 || leafIndex >= this.levels[0].length) {
      throw new RangeError(`Leaf index out of bounds: ${leafIndex}`);
    }

    const proof: Buffer[] = [];
    let idx = leafIndex;

    for (let lvl = 0; lvl < this.levels.length - 1; lvl++) {
      const nodes = this.levels[lvl];
      if (idx % 2 === 0) {
        if (idx + 1 < nodes.length) {
          proof.push(Buffer.from(nodes[idx + 1]));
        }
      } else {
        proof.push(Buffer.from(nodes[idx - 1]));
      }
      idx = Math.floor(idx / 2);
    }

    return proof;
  }

  getProofForLeaf(voterHash: Buffer): Buffer[] {
    const idx = this.leafIndexByHex.get(voterHash.toString("hex"));
    if (idx === undefined) {
      throw new Error("Voter hash not found in Merkle tree");
    }
    return this.getProofByIndex(idx);
  }

  getProofForDocumentId(documentId: string, electionSalt: string): VoterProofResult {
    const voterHash = deriveVoterHash(documentId, electionSalt);
    const proof = this.getProofForLeaf(voterHash);
    const merkleRoot = this.getRoot();

    return {
      voterHash,
      voterHashHex: voterHash.toString("hex"),
      merkleRoot,
      merkleRootHex: merkleRoot.toString("hex"),
      proof,
      proofHex: proof.map((node) => node.toString("hex")),
    };
  }

  static verifyProof(
    voterHash: Buffer,
    proof: Buffer[],
    expectedRoot: Buffer
  ): boolean {
    if (voterHash.length !== 32 || expectedRoot.length !== 32) {
      return false;
    }

    let current = voterHash;
    for (const sibling of proof) {
      if (sibling.length !== 32) {
        return false;
      }
      current = hashPair(current, sibling);
    }

    return Buffer.compare(current, expectedRoot) === 0;
  }
}
