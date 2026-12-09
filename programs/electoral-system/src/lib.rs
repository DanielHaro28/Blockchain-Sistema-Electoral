use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod merkle;
pub mod state;

use errors::ElectoralError;
use events::{MultisigInitialized, MultisigMembersUpdated, ProposalApproved, ProposalCreated};
use state::{
    apply_proposal_approval, validate_multisig_params, validate_proposal_payload, MultisigConfig,
    Proposal, ProposalAction, ProposalPayload, ProposalStatus, MULTISIG_SEED, PROPOSAL_SEED,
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
