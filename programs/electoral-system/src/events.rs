//! On-chain Anchor events.

use anchor_lang::prelude::*;

use crate::state::{ProposalAction, ProposalStatus};

#[event]
pub struct MultisigInitialized {
    pub members: Vec<Pubkey>,
    pub threshold: u8,
}

#[event]
pub struct ProposalCreated {
    pub proposal_id: u64,
    pub proposer: Pubkey,
    pub action: ProposalAction,
    pub status: ProposalStatus,
    pub expires_at: i64,
}

#[event]
pub struct ProposalApproved {
    pub proposal_id: u64,
    pub approver: Pubkey,
    pub approvals_count: u8,
    pub threshold: u8,
    pub status: ProposalStatus,
}

#[event]
pub struct MultisigMembersUpdated {
    pub proposal_id: u64,
    pub members: Vec<Pubkey>,
    pub threshold: u8,
}

#[event]
pub struct ElectionOpened {
    pub proposal_id: u64,
    pub election_id: u64,
    pub title: String,
    pub start_ts: i64,
    pub end_ts: i64,
    pub merkle_root: [u8; 32],
    pub candidate_count: u8,
}

#[event]
pub struct ElectionPaused {
    pub proposal_id: u64,
    pub election_id: u64,
}

#[event]
pub struct ElectionFinalized {
    pub proposal_id: u64,
    pub election_id: u64,
    pub total_votes: u64,
}

#[event]
pub struct VoteCast {
    pub election_id: u64,
    pub candidate_id: u8,
    pub voter_hash: [u8; 32],
    pub voted_at: i64,
}
