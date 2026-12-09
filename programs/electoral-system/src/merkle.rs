//! On-chain SHA-256 Merkle proof verification.
//!
//! Fase 1 (`feat/sc-voting-merkle`): implement lexicographically ordered
//! `SHA256(min(a, b) || max(a, b))` verification and validate against
//! `packages/shared/merkle-vectors.json` using `cargo test`.
