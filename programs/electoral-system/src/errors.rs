//! Custom program error codes.

use anchor_lang::prelude::*;

#[error_code]
pub enum ElectoralError {
    #[msg("Signer is not an authorized member of the multisig council")]
    UnauthorizedSigner,

    #[msg("Approval is invalid or the signer has already approved this proposal")]
    InvalidOrDuplicateApproval,

    #[msg("Proposal has expired")]
    ProposalExpired,

    #[msg("Election is not active or is outside its voting window")]
    ElectionNotActive,

    #[msg("Invalid Merkle proof for voter eligibility")]
    InvalidMerkleProof,

    #[msg("Voter has already cast a vote in this election")]
    AlreadyVoted,

    #[msg("Invalid multisig configuration: check member count, duplicates, and threshold")]
    InvalidMultisigConfig,

    #[msg("Proposal is not in Pending status")]
    ProposalNotPending,

    #[msg("Proposal is not in Approved status")]
    ProposalNotApproved,

    #[msg("Proposal action does not match the provided payload")]
    ProposalActionMismatch,

    #[msg("Invalid proposal parameters")]
    InvalidProposalParams,

    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,
}
