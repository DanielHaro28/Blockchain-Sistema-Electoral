import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = resolve(__dirname, "../merkle-vectors.json");

function sha256(buf) {
  return createHash("sha256").update(buf).digest();
}

function deriveVoterHash(documentId, electionSalt) {
  return sha256(Buffer.from(`${documentId}:${electionSalt}`, "utf8"));
}

function hashPair(a, b) {
  const ordered =
    Buffer.compare(a, b) <= 0 ? Buffer.concat([a, b]) : Buffer.concat([b, a]);
  return sha256(ordered);
}

function buildTreeAndProofs(leaves) {
  if (leaves.length === 0) {
    throw new Error("Cannot build Merkle tree with 0 leaves");
  }

  const levels = [leaves];
  let current = leaves;
  while (current.length > 1) {
    const next = [];
    for (let i = 0; i < current.length; i += 2) {
      if (i + 1 < current.length) {
        next.push(hashPair(current[i], current[i + 1]));
      } else {
        // Odd node rule: "promote" unpaired tail node unchanged
        next.push(current[i]);
      }
    }
    levels.push(next);
    current = next;
  }

  const merkleRoot = current[0];

  const proofs = leaves.map((_, leafIndex) => {
    const proof = [];
    let idx = leafIndex;
    for (let lvl = 0; lvl < levels.length - 1; lvl++) {
      const nodes = levels[lvl];
      if (idx % 2 === 0) {
        if (idx + 1 < nodes.length) {
          proof.push(nodes[idx + 1]);
        }
      } else {
        proof.push(nodes[idx - 1]);
      }
      idx = Math.floor(idx / 2);
    }
    return proof;
  });

  return { merkleRoot, proofs };
}

function buildCase(name, description, electionSalt, documentIds) {
  const leafBuffers = documentIds.map((doc) =>
    deriveVoterHash(doc, electionSalt)
  );
  const { merkleRoot, proofs } = buildTreeAndProofs(leafBuffers);

  return {
    name,
    description,
    electionSalt,
    merkleRoot: merkleRoot.toString("hex"),
    voters: documentIds.map((documentId, i) => ({
      documentId,
      voterHash: leafBuffers[i].toString("hex"),
      merkleProof: proofs[i].map((p) => p.toString("hex")),
    })),
  };
}

const vectors = {
  specVersion: "1.0.0",
  hashAlgorithm: "SHA-256",
  leafPreimageFormat: "${documentId}:${electionSalt}",
  pairOrdering: "lexicographic-min-max",
  oddNodeRule: "promote",
  cases: [
    buildCase(
      "even-4-voters",
      "Balanced 4-leaf tree (depth 2)",
      "demo-election-2026-salt",
      ["0912345678", "0923456789", "0934567890", "0945678901"]
    ),
    buildCase(
      "odd-5-voters",
      "Odd 5-leaf tree testing unpaired tail node promotion",
      "odd-election-2026-salt",
      ["1710000001", "1710000002", "1710000003", "1710000004", "1710000005"]
    ),
    buildCase(
      "single-voter",
      "Single-leaf edge case where merkleRoot equals voterHash and proof is empty",
      "single-election-2026-salt",
      ["0999999999"]
    ),
  ],
};

writeFileSync(OUTPUT_PATH, JSON.stringify(vectors, null, 2) + "\n", "utf8");
console.log(`Generated ${OUTPUT_PATH} (${vectors.cases.length} cases).`);
