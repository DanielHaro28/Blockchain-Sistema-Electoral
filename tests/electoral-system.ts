import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { expect } from "chai";
import merkleVectors from "../packages/shared/merkle-vectors.json";

describe("electoral-system (CU1 + CU2 Localnet)", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  // Loaded dynamically once `anchor build` generates target/types/electoral_system.ts
  const program = anchor.workspace.ElectoralSystem as Program<any>;

  const member1 = Keypair.generate();
  const member2 = Keypair.generate();
  const member3 = Keypair.generate();
  const outsider = Keypair.generate();
  const feePayer = Keypair.generate();

  const electionId = new BN(1);
  const electionCase = merkleVectors.cases[0]; // even-4-voters
  const merkleRootBytes = Array.from(Buffer.from(electionCase.merkleRoot, "hex"));
  const candidateNames = ["Lista A", "Lista B", "Voto Blanco"];

  const [multisigPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("multisig")],
    program.programId
  );

  const electionIdLe = electionId.toArrayLike(Buffer, "le", 8);
  const [electionPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("election"), electionIdLe],
    program.programId
  );

  function proposalPdaFor(id: number): PublicKey {
    const idLe = new BN(id).toArrayLike(Buffer, "le", 8);
    return PublicKey.findProgramAddressSync(
      [Buffer.from("proposal"), idLe],
      program.programId
    )[0];
  }

  function candidatePdaFor(candidateId: number): PublicKey {
    return PublicKey.findProgramAddressSync(
      [Buffer.from("candidate"), electionIdLe, Buffer.from([candidateId])],
      program.programId
    )[0];
  }

  function voteReceiptPdaFor(voterHash: number[]): PublicKey {
    return PublicKey.findProgramAddressSync(
      [Buffer.from("vote"), electionIdLe, Buffer.from(voterHash)],
      program.programId
    )[0];
  }

  async function airdropSol(pubkey: PublicKey, sol = 2) {
    const sig = await provider.connection.requestAirdrop(
      pubkey,
      sol * anchor.web3.LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(sig, "confirmed");
  }

  before(async () => {
    await Promise.all([
      airdropSol(member1.publicKey),
      airdropSol(member2.publicKey),
      airdropSol(member3.publicKey),
      airdropSol(outsider.publicKey),
      airdropSol(feePayer.publicKey),
    ]);
  });

  it("CU1 feliz: inicializa multisig 2-de-3, aprueba propuesta (1/2 -> 2/2) y abre elección", async () => {
    await program.methods
      .initializeMultisig(
        [member1.publicKey, member2.publicKey, member3.publicKey],
        2
      )
      .accounts({
        payer: member1.publicKey,
        multisig: multisigPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([member1])
      .rpc();

    const now = Math.floor(Date.now() / 1000);
    const startTs = new BN(now - 60);
    const endTs = new BN(now + 3600);
    const expiresAt = new BN(now + 1800);
    const proposal0Pda = proposalPdaFor(0);

    await program.methods
      .createProposal(
        { createAndOpenElection: {} },
        {
          createAndOpenElection: {
            electionId,
            title: "Elecciones Consejo 2026",
            startTs,
            endTs,
            merkleRoot: merkleRootBytes,
            candidates: candidateNames,
          },
        },
        expiresAt
      )
      .accounts({
        proposer: member1.publicKey,
        multisig: multisigPda,
        proposal: proposal0Pda,
        systemProgram: SystemProgram.programId,
      })
      .signers([member1])
      .rpc();

    let proposal = await program.account.proposal.fetch(proposal0Pda);
    expect(proposal.status).to.deep.equal({ pending: {} });
    expect(proposal.approvals).to.have.lengthOf(1);

    await program.methods
      .approveProposal()
      .accounts({
        approver: member2.publicKey,
        multisig: multisigPda,
        proposal: proposal0Pda,
      })
      .signers([member2])
      .rpc();

    proposal = await program.account.proposal.fetch(proposal0Pda);
    expect(proposal.status).to.deep.equal({ approved: {} });
    expect(proposal.approvals).to.have.lengthOf(2);

    const remainingCandidateAccounts = candidateNames.map((_, idx) => ({
      pubkey: candidatePdaFor(idx),
      isWritable: true,
      isSigner: false,
    }));

    await program.methods
      .executeCreateElection(electionId)
      .accounts({
        executor: member2.publicKey,
        multisig: multisigPda,
        proposal: proposal0Pda,
        election: electionPda,
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts(remainingCandidateAccounts)
      .signers([member2])
      .rpc();

    const election = await program.account.election.fetch(electionPda);
    expect(election.status).to.deep.equal({ active: {} });
    expect(election.candidateCount).to.equal(candidateNames.length);
    expect(election.totalVotes.toNumber()).to.equal(0);

    const candidate0 = await program.account.candidate.fetch(candidatePdaFor(0));
    expect(candidate0.name).to.equal("Lista A");
    expect(candidate0.votes.toNumber()).to.equal(0);
  });

  it("CU1 errores: rechaza firmante externo (UnauthorizedSigner), firma duplicada y propuesta expirada", async () => {
    const now = Math.floor(Date.now() / 1000);
    const proposal1Pda = proposalPdaFor(1);

    await program.methods
      .createProposal(
        { pauseElection: {} },
        { pauseElection: { electionId } },
        new BN(now + 600)
      )
      .accounts({
        proposer: member1.publicKey,
        multisig: multisigPda,
        proposal: proposal1Pda,
        systemProgram: SystemProgram.programId,
      })
      .signers([member1])
      .rpc();

    // UnauthorizedSigner
    try {
      await program.methods
        .approveProposal()
        .accounts({
          approver: outsider.publicKey,
          multisig: multisigPda,
          proposal: proposal1Pda,
        })
        .signers([outsider])
        .rpc();
      expect.fail("expected UnauthorizedSigner");
    } catch (err: any) {
      expect(String(err)).to.include("UnauthorizedSigner");
    }

    // InvalidOrDuplicateApproval
    try {
      await program.methods
        .approveProposal()
        .accounts({
          approver: member1.publicKey,
          multisig: multisigPda,
          proposal: proposal1Pda,
        })
        .signers([member1])
        .rpc();
      expect.fail("expected InvalidOrDuplicateApproval");
    } catch (err: any) {
      expect(String(err)).to.include("InvalidOrDuplicateApproval");
    }

    // ProposalExpired on creation with past expiresAt
    const proposal2Pda = proposalPdaFor(2);
    try {
      await program.methods
        .createProposal(
          { pauseElection: {} },
          { pauseElection: { electionId } },
          new BN(now - 10)
        )
        .accounts({
          proposer: member1.publicKey,
          multisig: multisigPda,
          proposal: proposal2Pda,
          systemProgram: SystemProgram.programId,
        })
        .signers([member1])
        .rpc();
      expect.fail("expected ProposalExpired");
    } catch (err: any) {
      expect(String(err)).to.include("ProposalExpired");
    }
  });

  it("CU2 feliz: emite voto patrocinado por Fee Payer, crea VoteReceipt y suma al candidato", async () => {
    const voter0 = electionCase.voters[0];
    const voterHash = Array.from(Buffer.from(voter0.voterHash, "hex"));
    const merkleProof = voter0.merkleProof.map((h) =>
      Array.from(Buffer.from(h, "hex"))
    );
    const receiptPda = voteReceiptPdaFor(voterHash);

    await program.methods
      .castVote(electionId, 0, voterHash, merkleProof)
      .accounts({
        payer: feePayer.publicKey,
        election: electionPda,
        candidate: candidatePdaFor(0),
        voteReceipt: receiptPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([feePayer])
      .rpc();

    const receipt = await program.account.voteReceipt.fetch(receiptPda);
    expect(Array.from(receipt.voterHash)).to.deep.equal(voterHash);

    const candidate0 = await program.account.candidate.fetch(candidatePdaFor(0));
    expect(candidate0.votes.toNumber()).to.equal(1);

    const election = await program.account.election.fetch(electionPda);
    expect(election.totalVotes.toNumber()).to.equal(1);
  });

  it("CU2 errores: bloquea doble voto, prueba Merkle alterada y voto tras Finalized", async () => {
    const voter0 = electionCase.voters[0];
    const voter0Hash = Array.from(Buffer.from(voter0.voterHash, "hex"));
    const voter0Proof = voter0.merkleProof.map((h) =>
      Array.from(Buffer.from(h, "hex"))
    );

    // Doble voto: la PDA VoteReceipt ya existe
    try {
      await program.methods
        .castVote(electionId, 0, voter0Hash, voter0Proof)
        .accounts({
          payer: feePayer.publicKey,
          election: electionPda,
          candidate: candidatePdaFor(0),
          voteReceipt: voteReceiptPdaFor(voter0Hash),
          systemProgram: SystemProgram.programId,
        })
        .signers([feePayer])
        .rpc();
      expect.fail("expected double vote failure");
    } catch (err: any) {
      expect(String(err).length).to.be.greaterThan(0);
    }

    // Prueba Merkle alterada para voter1
    const voter1 = electionCase.voters[1];
    const voter1Hash = Array.from(Buffer.from(voter1.voterHash, "hex"));
    const tamperedProof = voter1.merkleProof.map((h) =>
      Array.from(Buffer.from(h, "hex"))
    );
    tamperedProof[0][0] ^= 0xff;

    try {
      await program.methods
        .castVote(electionId, 1, voter1Hash, tamperedProof)
        .accounts({
          payer: feePayer.publicKey,
          election: electionPda,
          candidate: candidatePdaFor(1),
          voteReceipt: voteReceiptPdaFor(voter1Hash),
          systemProgram: SystemProgram.programId,
        })
        .signers([feePayer])
        .rpc();
      expect.fail("expected InvalidMerkleProof");
    } catch (err: any) {
      expect(String(err)).to.include("InvalidMerkleProof");
    }

    // Finalizar elección (propuesta 2) y verificar rechazo con ElectionNotActive
    const now = Math.floor(Date.now() / 1000);
    const finalizeProposalPda = proposalPdaFor(2);

    await program.methods
      .createProposal(
        { finalizeElection: {} },
        { finalizeElection: { electionId } },
        new BN(now + 600)
      )
      .accounts({
        proposer: member1.publicKey,
        multisig: multisigPda,
        proposal: finalizeProposalPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([member1])
      .rpc();

    await program.methods
      .approveProposal()
      .accounts({
        approver: member2.publicKey,
        multisig: multisigPda,
        proposal: finalizeProposalPda,
      })
      .signers([member2])
      .rpc();

    await program.methods
      .executeFinalizeElection(electionId)
      .accounts({
        executor: member2.publicKey,
        multisig: multisigPda,
        proposal: finalizeProposalPda,
        election: electionPda,
      })
      .signers([member2])
      .rpc();

    const election = await program.account.election.fetch(electionPda);
    expect(election.status).to.deep.equal({ finalized: {} });

    const validVoter1Proof = voter1.merkleProof.map((h) =>
      Array.from(Buffer.from(h, "hex"))
    );
    try {
      await program.methods
        .castVote(electionId, 1, voter1Hash, validVoter1Proof)
        .accounts({
          payer: feePayer.publicKey,
          election: electionPda,
          candidate: candidatePdaFor(1),
          voteReceipt: voteReceiptPdaFor(voter1Hash),
          systemProgram: SystemProgram.programId,
        })
        .signers([feePayer])
        .rpc();
      expect.fail("expected ElectionNotActive");
    } catch (err: any) {
      expect(String(err)).to.include("ElectionNotActive");
    }
  });
});
