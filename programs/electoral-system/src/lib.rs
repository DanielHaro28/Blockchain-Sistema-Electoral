use anchor_lang::prelude::*;
use anchor_lang::system_program::{create_account, CreateAccount};

pub mod errors;
pub mod events;
pub mod merkle;
pub mod state;

use errors::ElectoralError;
use events::{
    ElectionFinalized, ElectionOpened, ElectionPaused, MultisigInitialized, MultisigMembersUpdated,
    ProposalApproved, ProposalCreated, VoteCast,
};
use state::{
    apply_proposal_approval, validate_multisig_params, validate_proposal_payload,
    validate_vote_window, Candidate, Election, ElectionStatus, MultisigConfig, Proposal,
    ProposalAction, ProposalPayload, ProposalStatus, VoteReceipt, CANDIDATE_SEED, ELECTION_SEED,
    MAX_MERKLE_PROOF_DEPTH, MULTISIG_SEED, PROPOSAL_SEED, VOTE_RECEIPT_SEED,
};

declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");

#[program]
pub mod electoral_system {
    use super::*;

    /// Initializes the M-of-N multisig council configuration.
    pub fn initialize_multisig(
        ctx: Context<InitializeMultisig>,
        members: Vec<Pubkey>,
        threshold: u8,
    ) -> Result<()> {
        validate_multisig_params(&members, threshold)?;

        let multisig = &mut ctx.accounts.multisig;
        multisig.members = members.clone();
        multisig.threshold = threshold;
        multisig.proposal_count = 0;
        multisig.bump = ctx.bumps.multisig;

        emit!(MultisigInitialized { members, threshold });
        Ok(())
    }

    /// Creates a new governance proposal with 1 initial approval from the proposer.
    pub fn create_proposal(
        ctx: Context<CreateProposal>,
        action: ProposalAction,
        payload: ProposalPayload,
        expires_at: i64,
    ) -> Result<()> {
        let proposer = ctx.accounts.proposer.key();
        let multisig = &mut ctx.accounts.multisig;
        require!(
            multisig.is_member(&proposer),
            ElectoralError::UnauthorizedSigner
        );

        let now = Clock::get()?.unix_timestamp;
        require!(expires_at > now, ElectoralError::ProposalExpired);
        validate_proposal_payload(action, &payload)?;

        let proposal_id = multisig.proposal_count;
        multisig.proposal_count = multisig
            .proposal_count
            .checked_add(1)
            .ok_or(ElectoralError::ArithmeticOverflow)?;

        let status = if multisig.threshold == 1 {
            ProposalStatus::Approved
        } else {
            ProposalStatus::Pending
        };

        let proposal = &mut ctx.accounts.proposal;
        proposal.id = proposal_id;
        proposal.proposer = proposer;
        proposal.action = action;
        proposal.approvals = vec![proposer];
        proposal.status = status;
        proposal.expires_at = expires_at;
        proposal.payload = payload;
        proposal.bump = ctx.bumps.proposal;

        emit!(ProposalCreated {
            proposal_id,
            proposer,
            action,
            status,
            expires_at,
        });
        Ok(())
    }

    /// Records a council member's approval on a pending proposal.
    pub fn approve_proposal(ctx: Context<ApproveProposal>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let approver = ctx.accounts.approver.key();
        let multisig = &ctx.accounts.multisig;
        let proposal = &mut ctx.accounts.proposal;

        apply_proposal_approval(multisig, proposal, approver, now)?;

        emit!(ProposalApproved {
            proposal_id: proposal.id,
            approver,
            approvals_count: proposal.approvals.len() as u8,
            threshold: multisig.threshold,
            status: proposal.status,
        });
        Ok(())
    }

    /// Executes an approved UpdateMembers proposal to rotate council signers or threshold.
    pub fn execute_update_members(ctx: Context<ExecuteUpdateMembers>) -> Result<()> {
        let executor = ctx.accounts.executor.key();
        let multisig = &mut ctx.accounts.multisig;
        let proposal = &mut ctx.accounts.proposal;

        require!(
            multisig.is_member(&executor),
            ElectoralError::UnauthorizedSigner
        );
        require!(
            proposal.status == ProposalStatus::Approved,
            ElectoralError::ProposalNotApproved
        );
        require!(
            proposal.action == ProposalAction::UpdateMembers,
            ElectoralError::ProposalActionMismatch
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now <= proposal.expires_at, ElectoralError::ProposalExpired);

        let (new_members, new_threshold) = match &proposal.payload {
            ProposalPayload::UpdateMembers {
                new_members,
                new_threshold,
            } => (new_members.clone(), *new_threshold),
            _ => return err!(ElectoralError::ProposalActionMismatch),
        };

        validate_multisig_params(&new_members, new_threshold)?;

        multisig.members = new_members.clone();
        multisig.threshold = new_threshold;
        proposal.status = ProposalStatus::Executed;

        emit!(MultisigMembersUpdated {
            proposal_id: proposal.id,
            members: new_members,
            threshold: new_threshold,
        });
        Ok(())
    }

    /// Executes an approved CreateAndOpenElection proposal, initializing Election and Candidate PDAs.
    pub fn execute_create_election<'info>(
        ctx: Context<'info, ExecuteCreateElection<'info>>,
        election_id: u64,
    ) -> Result<()> {
        let executor = ctx.accounts.executor.key();
        let multisig = &ctx.accounts.multisig;
        let proposal = &mut ctx.accounts.proposal;

        require!(
            multisig.is_member(&executor),
            ElectoralError::UnauthorizedSigner
        );
        require!(
            proposal.status == ProposalStatus::Approved,
            ElectoralError::ProposalNotApproved
        );
        require!(
            proposal.action == ProposalAction::CreateAndOpenElection,
            ElectoralError::ProposalActionMismatch
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now <= proposal.expires_at, ElectoralError::ProposalExpired);

        let (payload_election_id, title, start_ts, end_ts, merkle_root, candidates) =
            match &proposal.payload {
                ProposalPayload::CreateAndOpenElection {
                    election_id: pid,
                    title,
                    start_ts,
                    end_ts,
                    merkle_root,
                    candidates,
                } => (
                    *pid,
                    title.clone(),
                    *start_ts,
                    *end_ts,
                    *merkle_root,
                    candidates.clone(),
                ),
                _ => return err!(ElectoralError::ProposalActionMismatch),
            };

        require!(
            payload_election_id == election_id,
            ElectoralError::InvalidProposalParams
        );
        require!(
            ctx.remaining_accounts.len() == candidates.len(),
            ElectoralError::InvalidProposalParams
        );

        let election = &mut ctx.accounts.election;
        election.id = election_id;
        election.title = title.clone();
        election.start_ts = start_ts;
        election.end_ts = end_ts;
        election.merkle_root = merkle_root;
        election.status = ElectionStatus::Active;
        election.candidate_count = candidates.len() as u8;
        election.total_votes = 0;
        election.bump = ctx.bumps.election;

        let election_id_bytes = election_id.to_le_bytes();
        let space = 8 + Candidate::INIT_SPACE;
        let lamports = Rent::get()?.minimum_balance(space);

        for (idx, candidate_name) in candidates.iter().enumerate() {
            let candidate_id = idx as u8;
            let candidate_ai = &ctx.remaining_accounts[idx];
            let (expected_pda, bump) = Pubkey::find_program_address(
                &[CANDIDATE_SEED, &election_id_bytes, &[candidate_id]],
                ctx.program_id,
            );
            require!(
                candidate_ai.key() == expected_pda
                    && candidate_ai.is_writable
                    && candidate_ai.data_is_empty(),
                ElectoralError::InvalidProposalParams
            );

            let bump_seed = [bump];
            let candidate_id_seed = [candidate_id];
            let signer_seeds: &[&[u8]] = &[
                CANDIDATE_SEED,
                &election_id_bytes,
                &candidate_id_seed,
                &bump_seed,
            ];

            create_account(
                CpiContext::new_with_signer(
                    ctx.accounts.system_program.key(),
                    CreateAccount {
                        from: ctx.accounts.executor.to_account_info(),
                        to: candidate_ai.to_account_info(),
                    },
                    &[signer_seeds],
                ),
                lamports,
                space as u64,
                ctx.program_id,
            )?;

            let candidate = Candidate {
                election_id,
                candidate_id,
                name: candidate_name.clone(),
                votes: 0,
                bump,
            };
            let mut data = candidate_ai.try_borrow_mut_data()?;
            let mut slice: &mut [u8] = &mut data;
            candidate.try_serialize(&mut slice)?;
        }

        proposal.status = ProposalStatus::Executed;

        emit!(ElectionOpened {
            proposal_id: proposal.id,
            election_id,
            title,
            start_ts,
            end_ts,
            merkle_root,
            candidate_count: election.candidate_count,
        });
        Ok(())
    }

    /// Executes an approved PauseElection proposal.
    pub fn execute_pause_election(
        ctx: Context<ExecuteElectionStateChange>,
        election_id: u64,
    ) -> Result<()> {
        let executor = ctx.accounts.executor.key();
        let multisig = &ctx.accounts.multisig;
        let proposal = &mut ctx.accounts.proposal;
        let election = &mut ctx.accounts.election;

        require!(
            multisig.is_member(&executor),
            ElectoralError::UnauthorizedSigner
        );
        require!(
            proposal.status == ProposalStatus::Approved,
            ElectoralError::ProposalNotApproved
        );
        require!(
            proposal.action == ProposalAction::PauseElection,
            ElectoralError::ProposalActionMismatch
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now <= proposal.expires_at, ElectoralError::ProposalExpired);

        let payload_election_id = match proposal.payload {
            ProposalPayload::PauseElection { election_id } => election_id,
            _ => return err!(ElectoralError::ProposalActionMismatch),
        };
        require!(
            payload_election_id == election_id && election.id == election_id,
            ElectoralError::InvalidProposalParams
        );
        require!(
            election.status == ElectionStatus::Active,
            ElectoralError::ElectionNotActive
        );

        election.status = ElectionStatus::Paused;
        proposal.status = ProposalStatus::Executed;

        emit!(ElectionPaused {
            proposal_id: proposal.id,
            election_id,
        });
        Ok(())
    }

    /// Executes an approved FinalizeElection proposal, sealing the election results.
    pub fn execute_finalize_election(
        ctx: Context<ExecuteElectionStateChange>,
        election_id: u64,
    ) -> Result<()> {
        let executor = ctx.accounts.executor.key();
        let multisig = &ctx.accounts.multisig;
        let proposal = &mut ctx.accounts.proposal;
        let election = &mut ctx.accounts.election;

        require!(
            multisig.is_member(&executor),
            ElectoralError::UnauthorizedSigner
        );
        require!(
            proposal.status == ProposalStatus::Approved,
            ElectoralError::ProposalNotApproved
        );
        require!(
            proposal.action == ProposalAction::FinalizeElection,
            ElectoralError::ProposalActionMismatch
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now <= proposal.expires_at, ElectoralError::ProposalExpired);

        let payload_election_id = match proposal.payload {
            ProposalPayload::FinalizeElection { election_id } => election_id,
            _ => return err!(ElectoralError::ProposalActionMismatch),
        };
        require!(
            payload_election_id == election_id && election.id == election_id,
            ElectoralError::InvalidProposalParams
        );
        require!(
            election.status != ElectionStatus::Finalized,
            ElectoralError::ElectionNotActive
        );

        election.status = ElectionStatus::Finalized;
        proposal.status = ProposalStatus::Executed;

        emit!(ElectionFinalized {
            proposal_id: proposal.id,
            election_id,
            total_votes: election.total_votes,
        });
        Ok(())
    }

    /// Casts a gasless vote (paid by Fee Payer) with atomic window, Merkle, and VoteReceipt PDA checks.
    pub fn cast_vote(
        ctx: Context<CastVote>,
        election_id: u64,
        candidate_id: u8,
        voter_hash: [u8; 32],
        merkle_proof: Vec<[u8; 32]>,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let election = &mut ctx.accounts.election;

        // 1. Election must be Active and within [start_ts, end_ts]
        validate_vote_window(election, now)?;

        // 2. Merkle proof must verify voter_hash against approved merkle_root
        require!(
            merkle_proof.len() <= MAX_MERKLE_PROOF_DEPTH,
            ElectoralError::InvalidMerkleProof
        );
        require!(
            merkle::verify_merkle_proof(&voter_hash, &merkle_proof, &election.merkle_root),
            ElectoralError::InvalidMerkleProof
        );

        // 3. VoteReceipt PDA (initialized via Anchor `init`) guarantees no double voting
        let vote_receipt = &mut ctx.accounts.vote_receipt;
        vote_receipt.election_id = election_id;
        vote_receipt.voter_hash = voter_hash;
        vote_receipt.voted_at = now;
        vote_receipt.bump = ctx.bumps.vote_receipt;

        let candidate = &mut ctx.accounts.candidate;
        candidate.votes = candidate
            .votes
            .checked_add(1)
            .ok_or(ElectoralError::ArithmeticOverflow)?;
        election.total_votes = election
            .total_votes
            .checked_add(1)
            .ok_or(ElectoralError::ArithmeticOverflow)?;

        emit!(VoteCast {
            election_id,
            candidate_id,
            voter_hash,
            voted_at: now,
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeMultisig<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        init,
        payer = payer,
        space = 8 + MultisigConfig::INIT_SPACE,
        seeds = [MULTISIG_SEED],
        bump
    )]
    pub multisig: Account<'info, MultisigConfig>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CreateProposal<'info> {
    #[account(mut)]
    pub proposer: Signer<'info>,

    #[account(
        mut,
        seeds = [MULTISIG_SEED],
        bump = multisig.bump
    )]
    pub multisig: Account<'info, MultisigConfig>,

    #[account(
        init,
        payer = proposer,
        space = 8 + Proposal::INIT_SPACE,
        seeds = [PROPOSAL_SEED, multisig.proposal_count.to_le_bytes().as_ref()],
        bump
    )]
    pub proposal: Account<'info, Proposal>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ApproveProposal<'info> {
    pub approver: Signer<'info>,

    #[account(
        seeds = [MULTISIG_SEED],
        bump = multisig.bump
    )]
    pub multisig: Account<'info, MultisigConfig>,

    #[account(
        mut,
        seeds = [PROPOSAL_SEED, proposal.id.to_le_bytes().as_ref()],
        bump = proposal.bump
    )]
    pub proposal: Account<'info, Proposal>,
}

#[derive(Accounts)]
pub struct ExecuteUpdateMembers<'info> {
    pub executor: Signer<'info>,

    #[account(
        mut,
        seeds = [MULTISIG_SEED],
        bump = multisig.bump
    )]
    pub multisig: Account<'info, MultisigConfig>,

    #[account(
        mut,
        seeds = [PROPOSAL_SEED, proposal.id.to_le_bytes().as_ref()],
        bump = proposal.bump
    )]
    pub proposal: Account<'info, Proposal>,
}

#[derive(Accounts)]
#[instruction(election_id: u64)]
pub struct ExecuteCreateElection<'info> {
    #[account(mut)]
    pub executor: Signer<'info>,

    #[account(
        seeds = [MULTISIG_SEED],
        bump = multisig.bump
    )]
    pub multisig: Account<'info, MultisigConfig>,

    #[account(
        mut,
        seeds = [PROPOSAL_SEED, proposal.id.to_le_bytes().as_ref()],
        bump = proposal.bump
    )]
    pub proposal: Account<'info, Proposal>,

    #[account(
        init,
        payer = executor,
        space = 8 + Election::INIT_SPACE,
        seeds = [ELECTION_SEED, election_id.to_le_bytes().as_ref()],
        bump
    )]
    pub election: Account<'info, Election>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(election_id: u64)]
pub struct ExecuteElectionStateChange<'info> {
    pub executor: Signer<'info>,

    #[account(
        seeds = [MULTISIG_SEED],
        bump = multisig.bump
    )]
    pub multisig: Account<'info, MultisigConfig>,

    #[account(
        mut,
        seeds = [PROPOSAL_SEED, proposal.id.to_le_bytes().as_ref()],
        bump = proposal.bump
    )]
    pub proposal: Account<'info, Proposal>,

    #[account(
        mut,
        seeds = [ELECTION_SEED, election_id.to_le_bytes().as_ref()],
        bump = election.bump
    )]
    pub election: Account<'info, Election>,
}

#[derive(Accounts)]
#[instruction(election_id: u64, candidate_id: u8, voter_hash: [u8; 32])]
pub struct CastVote<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,

    #[account(
        mut,
        seeds = [ELECTION_SEED, election_id.to_le_bytes().as_ref()],
        bump = election.bump
    )]
    pub election: Account<'info, Election>,

    #[account(
        mut,
        seeds = [CANDIDATE_SEED, election_id.to_le_bytes().as_ref(), &[candidate_id]],
        bump = candidate.bump,
        constraint = candidate.election_id == election.id && candidate.candidate_id == candidate_id @ ElectoralError::InvalidProposalParams
    )]
    pub candidate: Account<'info, Candidate>,

    #[account(
        init,
        payer = payer,
        space = 8 + VoteReceipt::INIT_SPACE,
        seeds = [VOTE_RECEIPT_SEED, election_id.to_le_bytes().as_ref(), voter_hash.as_ref()],
        bump
    )]
    pub vote_receipt: Account<'info, VoteReceipt>,

    pub system_program: Program<'info, System>,
}
