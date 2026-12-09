use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod merkle;
pub mod state;

declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");

#[program]
pub mod electoral_system {
    use super::*;

    /// Placeholder entrypoint for Fase 0 monorepo setup.
    /// Fase 1 instructions (`feat/sc-multisig` and `feat/sc-voting-merkle`) will be added here.
    pub fn initialize(_ctx: Context<Initialize>) -> Result<()> {
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
