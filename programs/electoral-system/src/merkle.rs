//! On-chain SHA-256 Merkle proof verification.
//!
//! Specification:
//! - Leaf: `voter_hash = SHA256(utf8(document_id + ":" + election_salt))`
//! - Internal node: `SHA256(min(a, b) || max(a, b))` (lexicographic byte comparison)
//! - Odd node rule: promote unpaired tail node without hashing

use sha2::{Digest, Sha256};

/// Hashes two 32-byte nodes in lexicographic order: `SHA256(min(a, b) || max(a, b))`.
pub fn hash_pair(a: &[u8; 32], b: &[u8; 32]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    if a <= b {
        hasher.update(a);
        hasher.update(b);
    } else {
        hasher.update(b);
        hasher.update(a);
    }
    hasher.finalize().into()
}

/// Verifies a Merkle proof against `expected_root` starting from `leaf`.
pub fn verify_merkle_proof(leaf: &[u8; 32], proof: &[[u8; 32]], expected_root: &[u8; 32]) -> bool {
    let mut current = *leaf;
    for sibling in proof {
        current = hash_pair(&current, sibling);
    }
    current == *expected_root
}

/// Derives the deterministic 32-byte `voter_hash = SHA256(utf8(document_id + ":" + election_salt))`.
pub fn derive_voter_hash(document_id: &str, election_salt: &str) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(document_id.as_bytes());
    hasher.update(b":");
    hasher.update(election_salt.as_bytes());
    hasher.finalize().into()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    fn decode_hex_32(hex: &str) -> [u8; 32] {
        assert_eq!(hex.len(), 64, "expected 64-char hex string");
        let mut out = [0u8; 32];
        for (i, chunk) in hex.as_bytes().chunks_exact(2).enumerate() {
            let s = std::str::from_utf8(chunk).expect("valid utf8 hex");
            out[i] = u8::from_str_radix(s, 16).expect("valid hex byte");
        }
        out
    }

    #[test]
    fn shared_merkle_vectors_match_exactly() {
        let raw = include_str!("../../../packages/shared/merkle-vectors.json");
        let data: Value = serde_json::from_str(raw).expect("valid merkle-vectors.json");

        assert_eq!(data["hashAlgorithm"].as_str(), Some("SHA-256"));
        assert_eq!(data["pairOrdering"].as_str(), Some("lexicographic-min-max"));
        assert_eq!(data["oddNodeRule"].as_str(), Some("promote"));

        let cases = data["cases"].as_array().expect("cases array");
        assert!(!cases.is_empty());

        for case in cases {
            let case_name = case["name"].as_str().unwrap_or("unknown");
            let salt = case["electionSalt"].as_str().expect("electionSalt");
            let expected_root =
                decode_hex_32(case["merkleRoot"].as_str().expect("merkleRoot hex"));
            let voters = case["voters"].as_array().expect("voters array");

            for voter in voters {
                let doc_id = voter["documentId"].as_str().expect("documentId");
                let expected_hash =
                    decode_hex_32(voter["voterHash"].as_str().expect("voterHash hex"));
                let derived = derive_voter_hash(doc_id, salt);
                assert_eq!(
                    derived, expected_hash,
                    "{case_name}/{doc_id}: voterHash mismatch"
                );

                let proof: Vec<[u8; 32]> = voter["merkleProof"]
                    .as_array()
                    .expect("merkleProof array")
                    .iter()
                    .map(|v| decode_hex_32(v.as_str().expect("proof hex")))
                    .collect();

                assert!(
                    verify_merkle_proof(&derived, &proof, &expected_root),
                    "{case_name}/{doc_id}: valid proof rejected"
                );
            }
        }
    }

    #[test]
    fn tampered_and_invalid_merkle_proofs_are_rejected() {
        let raw = include_str!("../../../packages/shared/merkle-vectors.json");
        let data: Value = serde_json::from_str(raw).expect("valid merkle-vectors.json");
        let first_case = &data["cases"][0];
        let expected_root = decode_hex_32(first_case["merkleRoot"].as_str().unwrap());
        let first_voter = &first_case["voters"][0];
        let leaf = decode_hex_32(first_voter["voterHash"].as_str().unwrap());
        let proof: Vec<[u8; 32]> = first_voter["merkleProof"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| decode_hex_32(v.as_str().unwrap()))
            .collect();

        // Tampered leaf
        let mut bad_leaf = leaf;
        bad_leaf[0] ^= 0xff;
        assert!(!verify_merkle_proof(&bad_leaf, &proof, &expected_root));

        // Tampered proof sibling
        let mut bad_proof = proof.clone();
        bad_proof[0][0] ^= 0xff;
        assert!(!verify_merkle_proof(&leaf, &bad_proof, &expected_root));

        // Wrong root
        let mut bad_root = expected_root;
        bad_root[0] ^= 0xff;
        assert!(!verify_merkle_proof(&leaf, &proof, &bad_root));

        // Truncated proof on multi-leaf tree
        assert!(!verify_merkle_proof(&leaf, &proof[..1], &expected_root));
    }
}
