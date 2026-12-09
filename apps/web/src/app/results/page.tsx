"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import {
  bytesToHex,
  ElectionStatusLabel,
  explorerAddressUrl,
  fetchAllProposalsByCount,
  fetchCandidatesForElection,
  fetchElectionsByIds,
  formatAnchorError,
  getMultisigPda,
  getReadonlyProgram,
  parseElectionStatus,
  PROGRAM_ID,
} from "@/lib/solana";

interface ElectionRecord {
  pda: PublicKey;
  id: number;
  title: string;
  startTs: number;
  endTs: number;
  merkleRootHex: string;
  status: ElectionStatusLabel;
  candidateCount: number;
  totalVotes: number;
}

interface CandidateRecord {
  pda: PublicKey;
  electionId: number;
  candidateId: number;
  name: string;
  votes: number;
}

const ELECTION_STATUS_STYLE: Record<ElectionStatusLabel, string> = {
  Active: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  Paused: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Finalized: "border-blue-500/40 bg-blue-500/10 text-blue-300",
};

function formatDate(unixSec: number): string {
  return new Date(unixSec * 1000).toLocaleString("es-EC", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function ResultsPage() {
  const { connection } = useConnection();
  const [elections, setElections] = useState<ElectionRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const program = getReadonlyProgram(connection);
      const msAcc: any = await (
        program.account as any
      ).multisigConfig.fetchNullable(getMultisigPda());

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

      const parsedElections: ElectionRecord[] = rawElections
        .map((item: any) => ({
          pda: item.publicKey,
          id: Number(item.account.id),
          title: item.account.title,
          startTs: Number(item.account.startTs),
          endTs: Number(item.account.endTs),
          merkleRootHex: bytesToHex(item.account.merkleRoot),
          status: parseElectionStatus(item.account.status),
          candidateCount: item.account.candidateCount,
          totalVotes: Number(item.account.totalVotes),
        }))
        .sort((a: ElectionRecord, b: ElectionRecord) => b.id - a.id);

      const candidateBatches = await Promise.all(
        parsedElections.map((el) =>
          fetchCandidatesForElection(program, el.id, el.candidateCount)
        )
      );
      const rawCandidates = candidateBatches.flat();

      const parsedCandidates: CandidateRecord[] = rawCandidates.map(
        (item: any) => ({
          pda: item.publicKey,
          electionId: Number(item.account.electionId),
          candidateId: item.account.candidateId,
          name: item.account.name,
          votes: Number(item.account.votes),
        })
      );

      setElections(parsedElections);
      setCandidates(parsedCandidates);
      if (parsedElections.length > 0) {
        setSelectedId((prev) => prev ?? parsedElections[0].id);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(formatAnchorError(err));
    } finally {
      setLoading(false);
    }
  }, [connection]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(loadData, 10_000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadData]);

  const currentElection =
    elections.find((e) => e.id === selectedId) ?? elections[0] ?? null;

  const currentCandidates = currentElection
    ? candidates
        .filter((c) => c.electionId === currentElection.id)
        .sort((a, b) => b.votes - a.votes || a.candidateId - b.candidateId)
    : [];

  async function copyRoot(hex: string) {
    await navigator.clipboard.writeText(hex);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Tablero Público de Transparencia
          </h1>
          <p className="text-sm text-slate-400">
            Lectura directa desde Solana Devnet (sin wallet ni intermediarios)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900"
            />
            Auto-actualizar (10s)
          </label>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refrescar
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      {!currentElection ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-4 text-lg font-semibold text-white">
            {loading
              ? "Consultando elecciones en Solana Devnet..."
              : "No hay elecciones publicadas en Devnet todavía"}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            El Consejo Electoral debe aprobar y ejecutar una propuesta de
            apertura en{" "}
            <Link href="/admin" className="text-blue-400 underline">
              /admin
            </Link>
            .
          </p>
        </div>
      ) : (
        <>
          {elections.length > 1 && (
            <div className="flex items-center gap-3">
              <label className="text-sm text-slate-300">Elección:</label>
              <select
                value={currentElection.id}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {elections.map((el) => (
                  <option key={el.id} value={el.id}>
                    #{el.id} — {el.title} ({el.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Election Header & KPIs */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">
                    Elección #{currentElection.id}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      ELECTION_STATUS_STYLE[currentElection.status]
                    }`}
                  >
                    {currentElection.status}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-white">
                  {currentElection.title}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Ventana horaria: {formatDate(currentElection.startTs)} →{" "}
                  {formatDate(currentElection.endTs)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <a
                  href={explorerAddressUrl(currentElection.pda)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-blue-300 hover:border-blue-500"
                >
                  PDA Election
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={explorerAddressUrl(getMultisigPda())}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-300 hover:border-slate-500"
                >
                  PDA Multisig
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={explorerAddressUrl(PROGRAM_ID)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-slate-300 hover:border-slate-500"
                >
                  Program ID
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-xs text-slate-400">Total de Votos</div>
                <div className="mt-1 text-2xl font-bold text-white">
                  {currentElection.totalVotes}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-xs text-slate-400">Candidatos</div>
                <div className="mt-1 text-2xl font-bold text-white">
                  {currentElection.candidateCount}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Merkle Root del Padrón</span>
                  <button
                    type="button"
                    onClick={() => copyRoot(currentElection.merkleRootHex)}
                    className="inline-flex items-center gap-1 text-blue-300 hover:text-white"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
                <div className="mt-1 truncate font-mono text-xs text-slate-200">
                  {currentElection.merkleRootHex}
                </div>
              </div>
            </div>
          </section>

          {/* Candidates Scoreboard */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h3 className="text-lg font-semibold text-white">
              Escrutinio en Vivo
            </h3>
            <div className="mt-5 space-y-4">
              {currentCandidates.map((cand) => {
                const pct =
                  currentElection.totalVotes > 0
                    ? Math.round(
                        (cand.votes / currentElection.totalVotes) * 1000
                      ) / 10
                    : 0;
                return (
                  <div
                    key={cand.pda.toBase58()}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-400">
                          #{cand.candidateId}
                        </span>
                        <span className="font-semibold text-white">
                          {cand.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <span className="font-bold text-white">
                          {cand.votes} votos
                        </span>
                        <span className="w-14 text-right font-mono text-xs text-emerald-300">
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
