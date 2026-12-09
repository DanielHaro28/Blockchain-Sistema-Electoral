import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const VECTORS_PATH = resolve(__dirname, "../merkle-vectors.json");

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

function verifyProof(voterHash, proof, expectedRoot) {
  let current = voterHash;
  for (const sibling of proof) {
    current = hashPair(current, sibling);
  }
  return Buffer.compare(current, expectedRoot) === 0;
}

const data = JSON.parse(readFileSync(VECTORS_PATH, "utf8"));
assert.equal(data.hashAlgorithm, "SHA-256");
assert.equal(data.pairOrdering, "lexicographic-min-max");
assert.equal(data.oddNodeRule, "promote");

let totalVoters = 0;

for (const testCase of data.cases) {
  const expectedRoot = Buffer.from(testCase.merkleRoot, "hex");
  assert.equal(expectedRoot.length, 32, `${testCase.name}: root must be 32 bytes`);

  for (const voter of testCase.voters) {
    const derived = deriveVoterHash(voter.documentId, testCase.electionSalt);
    assert.equal(
      derived.toString("hex"),
      voter.voterHash,
      `${testCase.name}/${voter.documentId}: voterHash mismatch`
    );

    const proofBuffers = voter.merkleProof.map((hex) => {
      const buf = Buffer.from(hex, "hex");
      assert.equal(buf.length, 32, "proof element must be 32 bytes");
      return buf;
    });

    assert.equal(
      verifyProof(derived, proofBuffers, expectedRoot),
      true,
      `${testCase.name}/${voter.documentId}: valid proof failed`
    );

    totalVoters += 1;
  }
}

// Negative check: tampering a byte in voterHash must fail verification against even-4-voters root
const firstCase = data.cases[0];
const tamperedLeaf = Buffer.from(firstCase.voters[0].voterHash, "hex");
tamperedLeaf[0] ^= 0xff;
const tamperedOk = verifyProof(
  tamperedLeaf,
  firstCase.voters[0].merkleProof.map((h) => Buffer.from(h, "hex")),
  Buffer.from(firstCase.merkleRoot, "hex")
);
assert.equal(tamperedOk, false, "tampered leaf must be rejected");

console.log(
  `OK: verified ${data.cases.length} cases (${totalVoters} voter proofs) + 1 negative tampered-leaf check.`
);
