//! On-chain PDA state definitions and validation helpers.

use anchor_lang::prelude::*;

use crate::errors::ElectoralError;

pub const MULTISIG_SEED: &[u8] = b"multisig";
pub const PROPOSAL_SEED: &[u8] = b"proposal";
pub const ELECTION_SEED: &[u8] = b"election";
pub const CANDIDATE_SEED: &[u8] = b"candidate";
pub const VOTE_RECEIPT_SEED: &[u8] = b"vote";

pub const MAX_MULTISIG_MEMBERS: usize = 10;
pub const MAX_ELECTION_TITLE_LEN: usize = 100;
pub const MAX_CANDIDATES: usize = 10;
pub const MAX_CANDIDATE_NAME_LEN: usize = 64;
pub const MAX_MERKLE_PROOF_DEPTH: usize = 20;

#[account]
#[derive(InitSpace)]
pub struct MultisigConfig {
    #[max_len(MAX_MULTISIG_MEMBERS)]
    pub members: Vec<Pubkey>,
    pub threshold: u8,
    pub proposal_count: u64,
    pub bump: u8,
}

impl MultisigConfig {
    pub fn is_member(&self, key: &Pubkey) -> bool {
        self.members.iter().any(|member| member == key)
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq, InitSpace)]
pub enum ProposalAction {
    CreateAndOpenElection,
    FinalizeElection,
    PauseElection,
    UpdateMembers,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq, InitSpace)]
pub enum ProposalStatus {
    Pending,
    Approved,
    Executed,
    Expired,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug, PartialEq, Eq, InitSpace)]
pub enum ProposalPayload {
    CreateAndOpenElection {
        election_id: u64,
        #[max_len(MAX_ELECTION_TITLE_LEN)]
        title: String,
        start_ts: i64,
        end_ts: i64,
        merkle_root: [u8; 32],
        #[max_len(MAX_CANDIDATES, MAX_CANDIDATE_NAME_LEN)]
        candidates: Vec<String>,
    },
    FinalizeElection {
        election_id: u64,
    },
    PauseElection {
        election_id: u64,
    },
    UpdateMembers {
        #[max_len(MAX_MULTISIG_MEMBERS)]
        new_members: Vec<Pubkey>,
        new_threshold: u8,
    },
}

#[account]
#[derive(InitSpace)]
pub struct Proposal {
    pub id: u64,
    pub proposer: Pubkey,
    pub action: ProposalAction,
    #[max_len(MAX_MULTISIG_MEMBERS)]
    pub approvals: Vec<Pubkey>,
    pub status: ProposalStatus,
    pub expires_at: i64,
    pub payload: ProposalPayload,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq, InitSpace)]
pub enum ElectionStatus {
    Active,
    Paused,
    Finalized,
}

#[account]
#[derive(InitSpace)]
pub struct Election {
    pub id: u64,
    #[max_len(MAX_ELECTION_TITLE_LEN)]
    pub title: String,
    pub start_ts: i64,
    pub end_ts: i64,
    pub merkle_root: [u8; 32],
    pub status: ElectionStatus,
    pub candidate_count: u8,
    pub total_votes: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Candidate {
    pub election_id: u64,
    pub candidate_id: u8,
    #[max_len(MAX_CANDIDATE_NAME_LEN)]
    pub name: String,
    pub votes: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct VoteReceipt {
    pub election_id: u64,
    pub voter_hash: [u8; 32],
    pub voted_at: i64,
    pub bump: u8,
}

/// Validates that the election is `Active` and `now` falls within `[start_ts, end_ts]`.
pub fn validate_vote_window(election: &Election, now: i64) -> Result<()> {
    require!(
        election.status == ElectionStatus::Active
            && now >= election.start_ts
            && now <= election.end_ts,
        ElectoralError::ElectionNotActive
    );
    Ok(())
}

/// Validates multisig member list and threshold invariants.
pub fn validate_multisig_params(members: &[Pubkey], threshold: u8) -> Result<()> {
    require!(
        !members.is_empty() && members.len() <= MAX_MULTISIG_MEMBERS,
        ElectoralError::InvalidMultisigConfig
    );
    require!(
        threshold >= 1 && (threshold as usize) <= members.len(),
        ElectoralError::InvalidMultisigConfig
    );

    for (i, member) in members.iter().enumerate() {
        if members[i + 1..].contains(member) {
            return err!(ElectoralError::InvalidMultisigConfig);
        }
    }

    Ok(())
}

/// Validates that `action` matches `payload` and that payload parameters are well-formed.
pub fn validate_proposal_payload(
    action: ProposalAction,
    payload: &ProposalPayload,
) -> Result<()> {
    match (action, payload) {
        (
            ProposalAction::CreateAndOpenElection,
            ProposalPayload::CreateAndOpenElection {
                title,
                start_ts,
                end_ts,
                candidates,
                ..
            },
        ) => {
            require!(
                !title.trim().is_empty() && title.len() <= MAX_ELECTION_TITLE_LEN,
                ElectoralError::InvalidProposalParams
            );
            require!(start_ts < end_ts, ElectoralError::InvalidProposalParams);
            require!(
                !candidates.is_empty() && candidates.len() <= MAX_CANDIDATES,
                ElectoralError::InvalidProposalParams
            );
            for candidate in candidates {
                require!(
                    !candidate.trim().is_empty() && candidate.len() <= MAX_CANDIDATE_NAME_LEN,
                    ElectoralError::InvalidProposalParams
                );
            }
            Ok(())
        }
        (ProposalAction::FinalizeElection, ProposalPayload::FinalizeElection { .. }) => Ok(()),
        (ProposalAction::PauseElection, ProposalPayload::PauseElection { .. }) => Ok(()),
        (
            ProposalAction::UpdateMembers,
            ProposalPayload::UpdateMembers {
                new_members,
                new_threshold,
            },
        ) => validate_multisig_params(new_members, *new_threshold),
        _ => err!(ElectoralError::ProposalActionMismatch),
    }
}

/// Applies an approval from `approver` at timestamp `now`, transitioning to `Approved` if threshold is reached.
pub fn apply_proposal_approval(
    multisig: &MultisigConfig,
    proposal: &mut Proposal,
    approver: Pubkey,
    now: i64,
) -> Result<()> {
    require!(
        multisig.is_member(&approver),
        ElectoralError::UnauthorizedSigner
    );
    require!(
        proposal.status == ProposalStatus::Pending,
        ElectoralError::ProposalNotPending
    );
    require!(now <= proposal.expires_at, ElectoralError::ProposalExpired);
    require!(
        !proposal.approvals.contains(&approver),
        ElectoralError::InvalidOrDuplicateApproval
    );

    proposal.approvals.push(approver);
    if proposal.approvals.len() >= multisig.threshold as usize {
        proposal.status = ProposalStatus::Approved;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_members(count: usize) -> Vec<Pubkey> {
        (1..=count)
            .map(|i| Pubkey::new_from_array([i as u8; 32]))
            .collect()
    }

    fn sample_multisig(members: Vec<Pubkey>, threshold: u8) -> MultisigConfig {
        MultisigConfig {
            members,
            threshold,
            proposal_count: 0,
            bump: 255,
        }
    }

    fn sample_proposal(proposer: Pubkey, expires_at: i64) -> Proposal {
        Proposal {
            id: 0,
            proposer,
            action: ProposalAction::FinalizeElection,
            approvals: vec![proposer],
            status: ProposalStatus::Pending,
            expires_at,
            payload: ProposalPayload::FinalizeElection { election_id: 1 },
            bump: 254,
        }
    }

    #[test]
    fn validate_multisig_params_accepts_valid_2_of_3() {
        let members = sample_members(3);
        assert!(validate_multisig_params(&members, 2).is_ok());
    }

    #[test]
    fn validate_multisig_params_rejects_invalid_configs() {
        let members = sample_members(3);

        // Empty members
        assert!(validate_multisig_params(&[], 1).is_err());

        // Threshold 0 or > N
        assert!(validate_multisig_params(&members, 0).is_err());
        assert!(validate_multisig_params(&members, 4).is_err());

        // Duplicate members
        let dup = vec![members[0], members[1], members[0]];
        assert!(validate_multisig_params(&dup, 2).is_err());

        // Exceeds MAX_MULTISIG_MEMBERS
        let too_many = sample_members(MAX_MULTISIG_MEMBERS + 1);
        assert!(validate_multisig_params(&too_many, 2).is_err());
    }

    #[test]
    fn validate_proposal_payload_checks_invariants() {
        let valid_payload = ProposalPayload::CreateAndOpenElection {
            election_id: 1,
            title: "Elecciones Estudiantiles 2026".to_string(),
            start_ts: 1_000,
            end_ts: 2_000,
            merkle_root: [7u8; 32],
            candidates: vec!["Lista A".to_string(), "Lista B".to_string()],
        };
        assert!(
            validate_proposal_payload(ProposalAction::CreateAndOpenElection, &valid_payload)
                .is_ok()
        );

        // Action mismatch
        assert!(
            validate_proposal_payload(ProposalAction::FinalizeElection, &valid_payload).is_err()
        );

        // Invalid time window
        let bad_time = ProposalPayload::CreateAndOpenElection {
            election_id: 1,
            title: "Elecciones".to_string(),
            start_ts: 2_000,
            end_ts: 2_000,
            merkle_root: [0u8; 32],
            candidates: vec!["Lista A".to_string()],
        };
        assert!(
            validate_proposal_payload(ProposalAction::CreateAndOpenElection, &bad_time).is_err()
        );

        // Empty title / empty candidates
        let empty_title = ProposalPayload::CreateAndOpenElection {
            election_id: 1,
            title: "   ".to_string(),
            start_ts: 1_000,
            end_ts: 2_000,
            merkle_root: [0u8; 32],
            candidates: vec!["Lista A".to_string()],
        };
        assert!(
            validate_proposal_payload(ProposalAction::CreateAndOpenElection, &empty_title).is_err()
        );

        let no_candidates = ProposalPayload::CreateAndOpenElection {
            election_id: 1,
            title: "Elecciones".to_string(),
            start_ts: 1_000,
            end_ts: 2_000,
            merkle_root: [0u8; 32],
            candidates: vec![],
        };
        assert!(
            validate_proposal_payload(ProposalAction::CreateAndOpenElection, &no_candidates)
                .is_err()
        );

        // UpdateMembers payload validation
        let valid_update = ProposalPayload::UpdateMembers {
            new_members: sample_members(3),
            new_threshold: 2,
        };
        assert!(validate_proposal_payload(ProposalAction::UpdateMembers, &valid_update).is_ok());

        let invalid_update = ProposalPayload::UpdateMembers {
            new_members: sample_members(2),
            new_threshold: 3,
        };
        assert!(validate_proposal_payload(ProposalAction::UpdateMembers, &invalid_update).is_err());
    }

    #[test]
    fn apply_proposal_approval_happy_path_and_errors() {
        let members = sample_members(3);
        let multisig = sample_multisig(members.clone(), 2);
        let outsider = Pubkey::new_from_array([99u8; 32]);

        // Outsider cannot approve
        let mut p1 = sample_proposal(members[0], 5_000);
        let err_outsider = apply_proposal_approval(&multisig, &mut p1, outsider, 1_000).unwrap_err();
        assert_eq!(err_outsider, error!(ElectoralError::UnauthorizedSigner));

        // Duplicate approval by proposer rejected
        let err_dup = apply_proposal_approval(&multisig, &mut p1, members[0], 1_000).unwrap_err();
        assert_eq!(err_dup, error!(ElectoralError::InvalidOrDuplicateApproval));

        // Expired proposal rejected
        let err_exp = apply_proposal_approval(&multisig, &mut p1, members[1], 5_001).unwrap_err();
        assert_eq!(err_exp, error!(ElectoralError::ProposalExpired));

        // Valid second approval transitions Pending -> Approved (2/2)
        apply_proposal_approval(&multisig, &mut p1, members[1], 4_999).unwrap();
        assert_eq!(p1.status, ProposalStatus::Approved);
        assert_eq!(p1.approvals.len(), 2);

        // Further approval on Approved proposal rejected
        let err_not_pending =
            apply_proposal_approval(&multisig, &mut p1, members[2], 4_999).unwrap_err();
        assert_eq!(err_not_pending, error!(ElectoralError::ProposalNotPending));
    }

    #[test]
    fn account_init_space_within_solana_pda_limit() {
        assert!(8 + MultisigConfig::INIT_SPACE < 10_240);
        assert!(8 + Proposal::INIT_SPACE < 10_240);
        assert!(8 + Election::INIT_SPACE < 10_240);
        assert!(8 + Candidate::INIT_SPACE < 10_240);
        assert!(8 + VoteReceipt::INIT_SPACE < 10_240);
    }

    #[test]
    fn validate_vote_window_enforces_status_and_timestamps() {
        let mut election = Election {
            id: 1,
            title: "Eleccion 2026".to_string(),
            start_ts: 1_000,
            end_ts: 2_000,
            merkle_root: [1u8; 32],
            status: ElectionStatus::Active,
            candidate_count: 2,
            total_votes: 0,
            bump: 255,
        };

        // Inside [start_ts, end_ts] including exact boundaries
        assert!(validate_vote_window(&election, 1_000).is_ok());
        assert!(validate_vote_window(&election, 1_500).is_ok());
        assert!(validate_vote_window(&election, 2_000).is_ok());

        // Outside voting window
        assert_eq!(
            validate_vote_window(&election, 999).unwrap_err(),
            error!(ElectoralError::ElectionNotActive)
        );
        assert_eq!(
            validate_vote_window(&election, 2_001).unwrap_err(),
            error!(ElectoralError::ElectionNotActive)
        );

        // Non-active statuses
        election.status = ElectionStatus::Paused;
        assert_eq!(
            validate_vote_window(&election, 1_500).unwrap_err(),
            error!(ElectoralError::ElectionNotActive)
        );

        election.status = ElectionStatus::Finalized;
        assert_eq!(
            validate_vote_window(&election, 1_500).unwrap_err(),
            error!(ElectoralError::ElectionNotActive)
        );
    }
}
