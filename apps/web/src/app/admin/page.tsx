"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BN } from "@coral-xyz/anchor";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
} from "lucide-react";
import {
  API_URL,
  bytesToHex,
  DEMO_MERKLE_ROOT_4_VOTERS,
  ElectionStatusLabel,
  explorerAddressUrl,
  explorerTxUrl,
  fetchAllProposalsByCount,
  fetchElectionsByIds,
  formatAnchorError,
  getCandidatePda,
  getElectionPda,
  getMultisigPda,
  getProposalPda,
  getReadonlyProgram,
  getWalletProgram,
  hexToBytes32,
  parseElectionStatus,
  parseProposalAction,
  parseProposalStatus,
  ProposalActionLabel,
  ProposalStatusLabel,
  shortPubkey,
} from "@/lib/solana";

interface MultisigView {
  pda: PublicKey;
  members: PublicKey[];
  threshold: number;
  proposalCount: number;
}

interface ProposalView {
  pda: PublicKey;
  id: number;
  proposer: PublicKey;
  action: ProposalActionLabel;
  status: ProposalStatusLabel;
  approvals: PublicKey[];
  expiresAt: number;
  payload: any;
}

interface ElectionView {
  pda: PublicKey;
  id: number;
  title: string;
  startTs: number;
  endTs: number;
  status: ElectionStatusLabel;
  candidateCount: number;
  totalVotes: number;
}

function toLocalDatetimeInput(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatDate(unixSec: number): string {
  return new Date(unixSec * 1000).toLocaleString("es-EC", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

const STATUS_BADGE: Record<ProposalStatusLabel, string> = {
  Pending: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Approved: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  Executed: "border-blue-500/40 bg-blue-500/10 text-blue-300",
  Expired: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

export default function AdminPage() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  const [multisig, setMultisig] = useState<MultisigView | null>(null);
  const [proposals, setProposals] = useState<ProposalView[]>([]);
  const [elections, setElections] = useState<ElectionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [txSuccess, setTxSuccess] = useState<{
    message: string;
    txSig: string;
  } | null>(null);

  // Form state for CreateAndOpenElection
  const nowSec = Math.floor(Date.now() / 1000);
  const [electionId, setElectionId] = useState("1");
  const [title, setTitle] = useState("Elección Consejo Estudiantil 2026");
  const [startLocal, setStartLocal] = useState(() =>
    toLocalDatetimeInput(nowSec)
  );
  const [endLocal, setEndLocal] = useState(() =>
    toLocalDatetimeInput(nowSec + 15 * 60)
  );
  const [expiresHours, setExpiresHours] = useState("2");
  const [merkleRoot, setMerkleRoot] = useState(DEMO_MERKLE_ROOT_4_VOTERS);
  const [candidates, setCandidates] = useState<string[]>([
    "Lista A — Innovación",
    "Lista B — Unidad",
  ]);
  const [apiLoading, setApiLoading] = useState(false);

  const loadOnChainState = useCallback(async () => {
    setLoading(true);
    try {
      const program = getReadonlyProgram(connection);
      const multisigPda = getMultisigPda();
      const msAcc: any = await (
        program.account as any
      ).multisigConfig.fetchNullable(multisigPda);

      if (msAcc) {
        setMultisig({
          pda: multisigPda,
          members: msAcc.members,
          threshold: msAcc.threshold,
          proposalCount: Number(msAcc.proposalCount),
        });
      } else {
        setMultisig(null);
      }

      const proposalCount = msAcc ? Number(msAcc.proposalCount) : 0;
      const rawProposals = await fetchAllProposalsByCount(
        program,
        proposalCount
      );

      const candidateElectionIds = rawProposals
        .map((item) => item.account.payload?.createAndOpenElection?.electionId)
        .filter(Boolean)
        .map((id) => Number(id));
      const rawElections = await fetchElectionsByIds(program, [
        1,
        ...candidateElectionIds,
      ]);
      setErrorMsg(null);

      const parsedProposals: ProposalView[] = rawProposals
        .map((item: any) => ({
          pda: item.publicKey,
          id: Number(item.account.id),
          proposer: item.account.proposer,
          action: parseProposalAction(item.account.action),
          status: parseProposalStatus(item.account.status),
          approvals: item.account.approvals,
          expiresAt: Number(item.account.expiresAt),
          payload: item.account.payload,
        }))
        .sort((a: ProposalView, b: ProposalView) => b.id - a.id);

      const parsedElections: ElectionView[] = rawElections
        .map((item: any) => ({
          pda: item.publicKey,
          id: Number(item.account.id),
          title: item.account.title,
          startTs: Number(item.account.startTs),
          endTs: Number(item.account.endTs),
          status: parseElectionStatus(item.account.status),
          candidateCount: item.account.candidateCount,
          totalVotes: Number(item.account.totalVotes),
        }))
        .sort((a: ElectionView, b: ElectionView) => b.id - a.id);

      setProposals(parsedProposals);
      setElections(parsedElections);

      if (parsedElections.length > 0) {
        const nextId = Math.max(...parsedElections.map((e) => e.id)) + 1;
        setElectionId((prev) => (prev === "1" ? String(nextId) : prev));
      }
    } catch (err) {
      setErrorMsg(formatAnchorError(err));
    } finally {
      setLoading(false);
    }
  }, [connection]);

  useEffect(() => {
    loadOnChainState();
  }, [loadOnChainState]);

  const connectedIsMember = Boolean(
    wallet &&
      multisig?.members.some((m) => m.toBase58() === wallet.publicKey.toBase58())
  );

  function setDemoWindow15Min() {
    const now = Math.floor(Date.now() / 1000);
    setStartLocal(toLocalDatetimeInput(now));
    setEndLocal(toLocalDatetimeInput(now + 15 * 60));
  }

  async function handleFetchMerkleRootFromApi() {
    setApiLoading(true);
    setErrorMsg(null);
    try {
      const idNum = Number(electionId);
      const res = await fetch(`${API_URL}/api/elections/${idNum}/merkle-root`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ electionId: idNum }),
      });
      if (!res.ok) {
        throw new Error(`API respondió ${res.status}`);
      }
      const data = await res.json();
      if (!data.merkleRoot) {
        throw new Error("La respuesta de la API no incluye merkleRoot.");
      }
      setMerkleRoot(data.merkleRoot);
    } catch (err) {
      setErrorMsg(
        `No se pudo obtener el Merkle Root desde ${API_URL}: ${
          err instanceof Error ? err.message : String(err)
        }. Puedes usar "Usar raíz demo (4 votantes)" mientras el backend no esté activo.`
      );
    } finally {
      setApiLoading(false);
    }
  }

  async function handleCreateElectionProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!wallet || !multisig) return;
    setSubmitting(true);
    setErrorMsg(null);
    setTxSuccess(null);

    try {
      const idNum = Number(electionId);
      const startTs = Math.floor(new Date(startLocal).getTime() / 1000);
      const endTs = Math.floor(new Date(endLocal).getTime() / 1000);
      const expiresAt =
        Math.floor(Date.now() / 1000) + Math.max(1, Number(expiresHours)) * 3600;
      const cleanCandidates = candidates.map((c) => c.trim()).filter(Boolean);

      if (!Number.isInteger(idNum) || idNum < 1) {
        throw new Error("El ID de elección debe ser un entero positivo.");
      }
      if (!title.trim()) {
        throw new Error("Ingresa un título para la elección.");
      }
      if (startTs >= endTs) {
        throw new Error("La fecha de fin debe ser posterior a la de inicio.");
      }
      if (cleanCandidates.length === 0) {
        throw new Error("Agrega al menos un candidato.");
      }

      const rootBytes = hexToBytes32(merkleRoot);
      const program = getWalletProgram(connection, wallet);
      const proposalPda = getProposalPda(multisig.proposalCount);

      const txSig = await program.methods
        .createProposal(
          { createAndOpenElection: {} },
          {
            createAndOpenElection: {
              electionId: new BN(idNum),
              title: title.trim(),
              startTs: new BN(startTs),
              endTs: new BN(endTs),
              merkleRoot: rootBytes,
              candidates: cleanCandidates,
            },
          },
          new BN(expiresAt)
        )
        .accounts({
          proposer: wallet.publicKey,
          multisig: multisig.pda,
          proposal: proposalPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      setTxSuccess({
        message: `Propuesta #${multisig.proposalCount} creada (1/${multisig.threshold} firmas).`,
        txSig,
      });
      await loadOnChainState();
    } catch (err) {
      setErrorMsg(formatAnchorError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateStateChangeProposal(
    targetElectionId: number,
    kind: "pause" | "finalize"
  ) {
    if (!wallet || !multisig) return;
    setSubmitting(true);
    setErrorMsg(null);
    setTxSuccess(null);

    try {
      const program = getWalletProgram(connection, wallet);
      const proposalPda = getProposalPda(multisig.proposalCount);
      const expiresAt = Math.floor(Date.now() / 1000) + 2 * 3600;
      const idBn = new BN(targetElectionId);

      const action =
        kind === "pause" ? { pauseElection: {} } : { finalizeElection: {} };
      const payload =
        kind === "pause"
          ? { pauseElection: { electionId: idBn } }
          : { finalizeElection: { electionId: idBn } };

      const txSig = await program.methods
        .createProposal(action, payload, new BN(expiresAt))
        .accounts({
          proposer: wallet.publicKey,
          multisig: multisig.pda,
          proposal: proposalPda,
          systemProgram: SystemProgram.programId,
        })
        .rpc();

      setTxSuccess({
        message: `Propuesta #${multisig.proposalCount} (${
          kind === "pause" ? "Pausar" : "Finalizar"
        } elección #${targetElectionId}) creada.`,
        txSig,
      });
      await loadOnChainState();
    } catch (err) {
      setErrorMsg(formatAnchorError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(proposal: ProposalView) {
    if (!wallet || !multisig) return;
    setSubmitting(true);
    setErrorMsg(null);
    setTxSuccess(null);

    try {
      const program = getWalletProgram(connection, wallet);
      const txSig = await program.methods
        .approveProposal()
        .accounts({
          approver: wallet.publicKey,
          multisig: multisig.pda,
          proposal: proposal.pda,
        })
        .rpc();

      setTxSuccess({
        message: `Firma registrada en Propuesta #${proposal.id}.`,
        txSig,
      });
      await loadOnChainState();
    } catch (err) {
      setErrorMsg(formatAnchorError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExecute(proposal: ProposalView) {
    if (!wallet || !multisig) return;
    setSubmitting(true);
    setErrorMsg(null);
    setTxSuccess(null);

    try {
      const program = getWalletProgram(connection, wallet);
      let txSig = "";

      if (proposal.action === "CreateAndOpenElection") {
        const p = proposal.payload.createAndOpenElection;
        const targetId = Number(p.electionId);
        const electionPda = getElectionPda(targetId);
        const remainingAccounts = (p.candidates as string[]).map((_, idx) => ({
          pubkey: getCandidatePda(targetId, idx),
          isWritable: true,
          isSigner: false,
        }));

        txSig = await program.methods
          .executeCreateElection(new BN(targetId))
          .accounts({
            executor: wallet.publicKey,
            multisig: multisig.pda,
            proposal: proposal.pda,
            election: electionPda,
            systemProgram: SystemProgram.programId,
          })
          .remainingAccounts(remainingAccounts)
          .rpc();
      } else if (proposal.action === "FinalizeElection") {
        const targetId = Number(proposal.payload.finalizeElection.electionId);
        txSig = await program.methods
          .executeFinalizeElection(new BN(targetId))
          .accounts({
            executor: wallet.publicKey,
            multisig: multisig.pda,
            proposal: proposal.pda,
            election: getElectionPda(targetId),
          })
          .rpc();
      } else if (proposal.action === "PauseElection") {
        const targetId = Number(proposal.payload.pauseElection.electionId);
        txSig = await program.methods
          .executePauseElection(new BN(targetId))
          .accounts({
            executor: wallet.publicKey,
            multisig: multisig.pda,
            proposal: proposal.pda,
            election: getElectionPda(targetId),
          })
          .rpc();
      } else {
        txSig = await program.methods
          .executeUpdateMembers()
          .accounts({
            executor: wallet.publicKey,
            multisig: multisig.pda,
            proposal: proposal.pda,
          })
          .rpc();
      }

      setTxSuccess({
        message: `Propuesta #${proposal.id} (${proposal.action}) ejecutada on-chain.`,
        txSig,
      });
      await loadOnChainState();
    } catch (err) {
      setErrorMsg(formatAnchorError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Panel de Gobernanza Multifirma
          </h1>
          <p className="text-sm text-slate-400">
            Consejo Electoral (Phantom / Solflare en Solana Devnet)
          </p>
        </div>
        <button
          type="button"
          onClick={loadOnChainState}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Actualizar Devnet
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div className="flex-1">{errorMsg}</div>
        </div>
      )}

      {txSuccess && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <span>{txSuccess.message}</span>
          </div>
          <a
            href={explorerTxUrl(txSuccess.txSig)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-emerald-300 underline hover:text-white"
          >
            Ver en Solana Explorer
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      {/* MultisigConfig Status */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-white">
              Estado de MultisigConfig
            </h2>
          </div>
          {multisig && (
            <a
              href={explorerAddressUrl(multisig.pda)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-mono text-blue-300 hover:underline"
            >
              PDA: {shortPubkey(multisig.pda, 6)}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {!multisig ? (
          <p className="mt-4 text-sm text-slate-400">
            {loading
              ? "Consultando MultisigConfig en Devnet..."
              : "No se encontró MultisigConfig inicializado en Devnet."}
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-xs text-slate-400">Umbral requerido</div>
                <div className="mt-1 text-xl font-bold text-white">
                  {multisig.threshold} de {multisig.members.length} firmas
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-xs text-slate-400">Propuestas totales</div>
                <div className="mt-1 text-xl font-bold text-white">
                  {multisig.proposalCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-xs text-slate-400">Tu wallet</div>
                <div className="mt-1 text-sm font-medium">
                  {!wallet ? (
                    <span className="text-amber-300">
                      Conecta Phantom/Solflare arriba
                    </span>
                  ) : connectedIsMember ? (
                    <span className="text-emerald-300">
                      Miembro autorizado ({shortPubkey(wallet.publicKey)})
                    </span>
                  ) : (
                    <span className="text-rose-300">
                      Externa al Consejo ({shortPubkey(wallet.publicKey)})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                Firmantes del Consejo
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {multisig.members.map((m, idx) => {
                  const isMe =
                    wallet?.publicKey.toBase58() === m.toBase58();
                  return (
                    <div
                      key={m.toBase58()}
                      className={`rounded-lg border px-3 py-2 font-mono text-xs ${
                        isMe
                          ? "border-blue-500/50 bg-blue-500/10 text-blue-200"
                          : "border-slate-800 bg-slate-950/50 text-slate-300"
                      }`}
                    >
                      <span className="mr-2 text-slate-500">#{idx + 1}</span>
                      {shortPubkey(m, 6)}
                      {isMe ? " (tú)" : ""}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Create Election Proposal */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h2 className="text-lg font-semibold text-white">
          Nueva Propuesta: Crear y Abrir Elección
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Crea una propuesta <code className="text-slate-200">Pending</code>{" "}
          con tu firma inicial (1/{multisig?.threshold ?? 2}).
        </p>

        <form onSubmit={handleCreateElectionProposal} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                ID de Elección (u64)
              </label>
              <input
                type="number"
                min={1}
                value={electionId}
                onChange={(e) => setElectionId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300">
                Título de la Elección
              </label>
              <input
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Inicio de votación
              </label>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Fin de votación
              </label>
              <input
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                Expiración propuesta (horas)
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={expiresHours}
                  onChange={(e) => setExpiresHours(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={setDemoWindow15Min}
                  className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-700"
                >
                  Demo 15m
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-300">
                Merkle Root del Padrón (32 bytes hex)
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleFetchMerkleRootFromApi}
                  disabled={apiLoading}
                  className="rounded-md border border-blue-500/40 bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-300 hover:bg-blue-500/20 disabled:opacity-50"
                >
                  {apiLoading ? "Consultando API..." : "Obtener desde API"}
                </button>
                <button
                  type="button"
                  onClick={() => setMerkleRoot(DEMO_MERKLE_ROOT_4_VOTERS)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                >
                  Usar raíz demo (4 votantes)
                </button>
              </div>
            </div>
            <input
              type="text"
              value={merkleRoot}
              onChange={(e) => setMerkleRoot(e.target.value)}
              placeholder="64 caracteres hexadecimales"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                Candidatos ({candidates.length}/10)
              </label>
              {candidates.length < 10 && (
                <button
                  type="button"
                  onClick={() => setCandidates([...candidates, ""])}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar candidato
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {candidates.map((cand, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-6 text-xs text-slate-500">#{idx}</span>
                  <input
                    type="text"
                    maxLength={64}
                    value={cand}
                    onChange={(e) => {
                      const next = [...candidates];
                      next[idx] = e.target.value;
                      setCandidates(next);
                    }}
                    placeholder={`Nombre del candidato ${idx + 1}`}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                    required
                  />
                  {candidates.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setCandidates(candidates.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={!wallet || !multisig || submitting}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Enviando transacción..." : "Crear Propuesta (1/2)"}
          </button>
        </form>
      </section>

      {/* Active Elections Quick Actions */}
      {elections.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-lg font-semibold text-white">
            Elecciones On-Chain ({elections.length})
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {elections.map((el) => (
              <div
                key={el.pda.toBase58()}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-400">
                      Elección #{el.id}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-200">
                      {el.status}
                    </span>
                  </div>
                  <h3 className="mt-1 font-semibold text-white">{el.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {formatDate(el.startTs)} → {formatDate(el.endTs)} ·{" "}
                    {el.totalVotes} votos
                  </p>
                </div>

                {el.status !== "Finalized" && (
                  <div className="flex flex-wrap gap-2">
                    {el.status === "Active" && (
                      <button
                        type="button"
                        disabled={!wallet || submitting}
                        onClick={() =>
                          handleCreateStateChangeProposal(el.id, "pause")
                        }
                        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                      >
                        Proponer Pausa
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!wallet || submitting}
                      onClick={() =>
                        handleCreateStateChangeProposal(el.id, "finalize")
                      }
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      Proponer Cierre / Finalizar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Proposals Tray */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h2 className="text-lg font-semibold text-white">
          Bandeja de Propuestas ({proposals.length})
        </h2>

        {proposals.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">
            Aún no hay propuestas creadas en Devnet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {proposals.map((prop) => {
              const threshold = multisig?.threshold ?? 2;
              const pct = Math.min(
                100,
                Math.round((prop.approvals.length / threshold) * 100)
              );
              const alreadyApproved = Boolean(
                wallet &&
                  prop.approvals.some(
                    (a) => a.toBase58() === wallet.publicKey.toBase58()
                  )
              );

              return (
                <div
                  key={prop.pda.toBase58()}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">
                        Propuesta #{prop.id}
                      </span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-200">
                        {prop.action}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE[prop.status]
                        }`}
                      >
                        {prop.status}
                      </span>
                    </div>

                    <a
                      href={explorerAddressUrl(prop.pda)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 hover:text-blue-300"
                    >
                      {shortPubkey(prop.pda, 5)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  {prop.action === "CreateAndOpenElection" &&
                    prop.payload.createAndOpenElection && (
                      <div className="mt-3 space-y-1 text-xs text-slate-300">
                        <div>
                          <strong>
                            Elección #
                            {Number(prop.payload.createAndOpenElection.electionId)}
                            :
                          </strong>{" "}
                          {prop.payload.createAndOpenElection.title}
                        </div>
                        <div className="text-slate-400">
                          Candidatos:{" "}
                          {(
                            prop.payload.createAndOpenElection
                              .candidates as string[]
                          ).join(" · ")}
                        </div>
                        <div className="font-mono text-slate-400">
                          Merkle Root:{" "}
                          {bytesToHex(
                            prop.payload.createAndOpenElection.merkleRoot
                          ).slice(0, 20)}
                          ...
                        </div>
                      </div>
                    )}

                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs text-slate-400">
                      <span>
                        Firmas: {prop.approvals.length} / {threshold}
                      </span>
                      <span>Expira: {formatDate(prop.expiresAt)}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-blue-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {prop.approvals.map((a) => (
                        <span
                          key={a.toBase58()}
                          className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                        >
                          {shortPubkey(a)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {prop.status === "Pending" && (
                      <button
                        type="button"
                        disabled={!wallet || submitting || alreadyApproved}
                        onClick={() => handleApprove(prop)}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {alreadyApproved ? "Ya firmaste" : "Aprobar Firma"}
                      </button>
                    )}

                    {prop.status === "Approved" && (
                      <button
                        type="button"
                        disabled={!wallet || submitting}
                        onClick={() => handleExecute(prop)}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Ejecutar On-Chain
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
