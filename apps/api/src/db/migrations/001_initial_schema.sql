-- Initial off-chain schema for the Electoral System (PostgreSQL)
-- Stores citizen registry and audit logs strictly off-chain (no PII on Solana).

CREATE TABLE IF NOT EXISTS elections_offchain (
  id BIGINT PRIMARY KEY,
  title TEXT NOT NULL,
  election_salt TEXT NOT NULL,
  merkle_root VARCHAR(64),
  total_eligible_voters INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'finalized')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS voters (
  id BIGSERIAL PRIMARY KEY,
  election_id BIGINT NOT NULL REFERENCES elections_offchain(id) ON DELETE CASCADE,
  document_id VARCHAR(32) NOT NULL,
  full_name TEXT NOT NULL,
  is_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  otp_code VARCHAR(16) NOT NULL DEFAULT '123456',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_voters_election_document UNIQUE (election_id, document_id)
);

CREATE INDEX IF NOT EXISTS idx_voters_election_eligible_doc
  ON voters (election_id, is_eligible, document_id);

CREATE TABLE IF NOT EXISTS auth_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  election_id BIGINT REFERENCES elections_offchain(id) ON DELETE SET NULL,
  document_id VARCHAR(32) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  success BOOLEAN NOT NULL,
  detail TEXT,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_lookup
  ON auth_audit_logs (election_id, document_id, created_at DESC);
