"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  IdCard,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Vote,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  API_URL,
  ElectionStatusLabel,
  explorerTxUrl,
  fetchAllProposalsByCount,
  fetchCandidatesForElection,
  fetchElectionsByIds,
  formatAnchorError,
  getMultisigPda,
  getReadonlyProgram,
  parseElectionStatus,
} from "@/lib/solana";

interface ElectionOption {
  pda: PublicKey;
  id: number;
  title: string;
  startTs: number;
  endTs: number;
  status: ElectionStatusLabel;
  candidateCount: number;
}

interface CandidateOption {
  candidateId: number;
  name: string;
}

interface VoterSession {
  sessionToken: string;
  maskedName: string;
}

interface VoteReceiptData {
  txHash: string;
  explorerUrl: string;
  votedAt: string;
  electionId: number;
  electionTitle: string;
}

type Step = 1 | 2 | 3;

const STATUS_LABELS: Record<
  ElectionStatusLabel,
  { text: string; badgeClass: string }
> = {
  Active: {
    text: "Abierta para votación",
    badgeClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  },
  Paused: {
    text: "Pausada temporalmente",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
  Finalized: {
    text: "Finalizada",
    badgeClass: "border-blue-500/40 bg-blue-500/10 text-blue-300",
  },
};

const FRIENDLY_API_ERRORS: Record<string, string> = {
  VoterNotEligible:
    "Tu número de cédula no figura como habilitado en el padrón oficial para esta elección.",
  InvalidOtp:
    "El código de verificación (OTP) es incorrecto. Verifica e intenta nuevamente.",
  AlreadyVoted:
    "Ya registraste tu voto en esta elección. El sistema impide emitir más de un voto por ciudadano.",
  ElectionNotActive:
    "Esta elección no se encuentra abierta o está fuera de su horario oficial de votación.",
  InvalidMerkleProof:
    "No se pudo verificar tu elegibilidad en el padrón oficial aprobado.",
  InvalidSessionToken:
    "Tu sesión de votación expiró. Por favor vuelve a ingresar tu cédula y código OTP.",
  ElectionOrCandidateNotFound:
    "La elección o el candidato seleccionado aún no está disponible en el registro oficial.",
};

function formatFriendlyError(code?: string, fallback?: string): string {
  if (code && FRIENDLY_API_ERRORS[code]) {
    return FRIENDLY_API_ERRORS[code];
  }
  return fallback || "Ocurrió un error inesperado. Intenta nuevamente.";
}

function formatDateTime(unixSec: number): string {
  return new Date(unixSec * 1000).toLocaleString("es-EC", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function VoterPortalPage() {
  const { connection } = useConnection();

  // On-chain election & ballot data
  const [elections, setElections] = useState<ElectionOption[]>([]);
  const [selectedElectionId, setSelectedElectionId] = useState<number | null>(
    null
  );
  const [candidates, setCandidates] = useState<CandidateOption[]>([]);
  const [loadingElections, setLoadingElections] = useState(true);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Stepper state
  const [step, setStep] = useState<Step>(1);

  // Step 1: Identity verification
  const [documentId, setDocumentId] = useState("");
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [session, setSession] = useState<VoterSession | null>(null);

  // Step 2: Ballot selection & confirmation
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(
    null
  );
  const [confirmingBallot, setConfirmingBallot] = useState(false);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);

  // Step 3: Verifiable receipt
  const [receipt, setReceipt] = useState<VoteReceiptData | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);

  const selectedElection = useMemo(
    () => elections.find((e) => e.id === selectedElectionId) ?? null,
    [elections, selectedElectionId]
  );

  const selectedCandidate = useMemo(
    () =>
      candidates.find((c) => c.candidateId === selectedCandidateId) ?? null,
    [candidates, selectedCandidateId]
  );

  const loadElections = useCallback(async () => {
    setLoadingElections(true);
    setLoadError(null);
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
      const proposalElectionIds = rawProposals
        .map((item) => item.account.payload?.createAndOpenElection?.electionId)
        .filter(Boolean)
        .map((id) => Number(id));

      const rawElections = await fetchElectionsByIds(program, [
        1,
        ...proposalElectionIds,
      ]);

      const parsed: ElectionOption[] = rawElections
        .map((item: any) => ({
          pda: item.publicKey,
          id: Number(item.account.id),
          title: item.account.title,
          startTs: Number(item.account.startTs),
          endTs: Number(item.account.endTs),
          status: parseElectionStatus(item.account.status),
          candidateCount: Number(item.account.candidateCount),
        }))
        .sort((a, b) => {
          if (a.status === "Active" && b.status !== "Active") return -1;
          if (b.status === "Active" && a.status !== "Active") return 1;
          return b.id - a.id;
        });

      setElections(parsed);
      setSelectedElectionId((prev) => {
        if (prev && parsed.some((e) => e.id === prev)) return prev;
        return parsed[0]?.id ?? null;
      });
    } catch (err) {
      setLoadError(formatAnchorError(err));
    } finally {
      setLoadingElections(false);
    }
  }, [connection]);

  useEffect(() => {
    loadElections();
  }, [loadElections]);

  // Fetch candidates whenever the selected election changes
  useEffect(() => {
    if (!selectedElection) {
      setCandidates([]);
      return;
    }

    let cancelled = false;
    setLoadingCandidates(true);
    const program = getReadonlyProgram(connection);

    fetchCandidatesForElection(
      program,
      selectedElection.id,
      selectedElection.candidateCount
    )
      .then((raw) => {
        if (cancelled) return;
        const parsed: CandidateOption[] = raw
          .map((item: any) => ({
            candidateId: Number(item.account.candidateId),
            name: String(item.account.name),
          }))
          .sort((a, b) => a.candidateId - b.candidateId);
        setCandidates(parsed);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(formatAnchorError(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingCandidates(false);
      });

    return () => {
      cancelled = true;
    };
  }, [connection, selectedElection]);

  async function handleVerifyIdentity(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedElection) return;

    setAuthError(null);
    setVerifying(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          electionId: selectedElection.id,
          documentId: documentId.trim(),
          otp: otp.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.eligible || !data.sessionToken) {
        setAuthError(formatFriendlyError(data.code, data.message));
        return;
      }

      setSession({
        sessionToken: data.sessionToken,
        maskedName: data.maskedName || "Ciudadano verificado",
      });
      setSelectedCandidateId(null);
      setConfirmingBallot(false);
      setVoteError(null);
      setStep(2);
    } catch {
      setAuthError(
        "No se pudo conectar con el servicio de verificación electoral. Verifica que el backend esté disponible."
      );
    } finally {
      setVerifying(false);
    }
  }

  async function handleCastVote() {
    if (!selectedElection || !session || selectedCandidateId === null) return;

    setVoteError(null);
    setSubmittingVote(true);

    try {
      const res = await fetch(`${API_URL}/api/vote/relay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          electionId: selectedElection.id,
          candidateId: selectedCandidateId,
          sessionToken: session.sessionToken,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.txHash) {
        setVoteError(formatFriendlyError(data.code, data.message));
        setConfirmingBallot(false);
        return;
      }

      setReceipt({
        txHash: data.txHash,
        explorerUrl: data.explorerUrl || explorerTxUrl(data.txHash),
        votedAt: data.votedAt || new Date().toISOString(),
        electionId: selectedElection.id,
        electionTitle: selectedElection.title,
      });
      setStep(3);
    } catch {
      setVoteError(
        "No se pudo enviar tu voto en este momento. Revisa tu conexión e intenta nuevamente."
      );
      setConfirmingBallot(false);
    } finally {
      setSubmittingVote(false);
    }
  }

  function handleResetForNewVoter() {
    setStep(1);
    setDocumentId("");
    setOtp("");
    setAuthError(null);
    setSession(null);
    setSelectedCandidateId(null);
    setConfirmingBallot(false);
    setVoteError(null);
    setReceipt(null);
    setCopiedHash(false);
  }

  async function handleCopyTxHash() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.txHash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Vote className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">
                Portal del Votante
              </h1>
              <p className="text-sm text-slate-400">
                Votación ciudadana segura, gratuita y verificable — sin cuentas
                ni aplicaciones externas.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadElections}
            disabled={loadingElections}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingElections ? "animate-spin" : ""}`}
            />
            Actualizar
          </button>
        </div>

        {/* Stepper */}
        <ol className="mt-6 grid grid-cols-3 gap-2 text-xs">
          {[
            { num: 1 as Step, label: "1. Identificación" },
            { num: 2 as Step, label: "2. Boleta Electoral" },
            { num: 3 as Step, label: "3. Recibo Verificable" },
          ].map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <li
                key={item.num}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-medium transition ${
                  isCurrent
                    ? "border-violet-500/60 bg-violet-500/15 text-violet-200"
                    : isDone
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-slate-800 bg-slate-950/50 text-slate-500"
                }`}
              >
                {isDone && <Check className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Global load error */}
      {loadError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold">Error al consultar las elecciones</p>
            <p className="mt-0.5 text-xs text-rose-300">{loadError}</p>
          </div>
        </div>
      )}

      {/* STEP 1: Identity verification */}
      {step === 1 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-6">
          {/* Election selector */}
          <div>
            <label className="block text-sm font-medium text-slate-200">
              Proceso electoral
            </label>

            {loadingElections ? (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
                Buscando elecciones disponibles...
              </div>
            ) : elections.length === 0 ? (
              <div className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                <p className="font-medium">
                  No hay elecciones registradas todavía.
                </p>
                <p className="mt-1 text-xs text-amber-300/90">
                  El Consejo Electoral aún no ha abierto una jornada de
                  votación. Intenta actualizar en unos momentos.
                </p>
              </div>
            ) : (
              <div className="mt-2 space-y-3">
                <select
                  value={selectedElectionId ?? ""}
                  onChange={(e) => {
                    setSelectedElectionId(Number(e.target.value));
                    setAuthError(null);
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                >
                  {elections.map((el) => (
                    <option key={el.id} value={el.id}>
                      #{el.id} — {el.title} ({STATUS_LABELS[el.status].text})
                    </option>
                  ))}
                </select>

                {selectedElection && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-medium ${
                        STATUS_LABELS[selectedElection.status].badgeClass
                      }`}
                    >
                      {STATUS_LABELS[selectedElection.status].text}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDateTime(selectedElection.startTs)} —{" "}
                      {formatDateTime(selectedElection.endTs)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Identity form */}
          <form onSubmit={handleVerifyIdentity} className="space-y-4">
            <div>
              <label
                htmlFor="documentId"
                className="block text-sm font-medium text-slate-200"
              >
                Número de cédula / identificación
              </label>
              <div className="relative mt-1.5">
                <IdCard className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  id="documentId"
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="Ej. 0912345678"
                  value={documentId}
                  onChange={(e) => setDocumentId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="otp"
                className="block text-sm font-medium text-slate-200"
              >
                Código de verificación (OTP)
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  id="otp"
                  type="password"
                  required
                  autoComplete="one-time-code"
                  placeholder="Ingresa tu código de 6 dígitos"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Tu cédula nunca se publica en el registro público; solo se usa
                para validar tu habilitación en el padrón oficial.
              </p>
            </div>

            {authError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={
                verifying ||
                !selectedElection ||
                selectedElection.status !== "Active" ||
                !documentId.trim() ||
                !otp.trim()
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verificando padrón...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verificar identidad y continuar
                </>
              )}
            </button>

            {selectedElection && selectedElection.status !== "Active" && (
              <p className="text-center text-xs text-amber-300">
                Esta elección no está abierta actualmente (estado:{" "}
                {STATUS_LABELS[selectedElection.status].text}).
              </p>
            )}
          </form>
        </div>
      )}

      {/* STEP 2: Ballot */}
      {step === 2 && selectedElection && session && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-violet-300">
                Identidad verificada
              </p>
              <h2 className="text-lg font-bold text-white">
                {selectedElection.title}
              </h2>
              <p className="text-xs text-slate-400">
                Ciudadano habilitado:{" "}
                <span className="font-medium text-slate-200">
                  {session.maskedName}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetForNewVoter}
              disabled={submittingVote}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Cambiar votante
            </button>
          </div>

          {loadingCandidates ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
              Cargando boleta oficial...
            </div>
          ) : candidates.length === 0 ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              No se encontraron candidatos registrados para esta elección.
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-200">
                Selecciona una opción en la boleta:
              </p>
              <div className="grid gap-3">
                {candidates.map((cand) => {
                  const isSelected = selectedCandidateId === cand.candidateId;
                  return (
                    <button
                      key={cand.candidateId}
                      type="button"
                      disabled={submittingVote}
                      onClick={() => {
                        setSelectedCandidateId(cand.candidateId);
                        setConfirmingBallot(false);
                        setVoteError(null);
                      }}
                      className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                        isSelected
                          ? "border-violet-500 bg-violet-500/15 ring-1 ring-violet-500/60"
                          : "border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                            isSelected
                              ? "bg-violet-600 text-white"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {cand.candidateId + 1}
                        </span>
                        <span className="text-base font-semibold text-white">
                          {cand.name}
                        </span>
                      </div>
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-violet-400 bg-violet-500 text-white"
                            : "border-slate-600"
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {voteError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{voteError}</span>
            </div>
          )}

          {/* Confirmation box */}
          {selectedCandidate && !confirmingBallot && (
            <button
              type="button"
              onClick={() => setConfirmingBallot(true)}
              disabled={submittingVote}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
            >
              Continuar con {selectedCandidate.name}
            </button>
          )}

          {selectedCandidate && confirmingBallot && (
            <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <p className="text-sm font-semibold text-amber-200">
                Confirma tu elección
              </p>
              <p className="text-xs text-amber-100/90">
                Estás por emitir tu voto definitivo por{" "}
                <strong className="text-white">{selectedCandidate.name}</strong>.
                Una vez registrado en el libro público, tu voto es inmutable y
                no puede modificarse.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCastVote}
                  disabled={submittingVote}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60"
                >
                  {submittingVote ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Registrando voto...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmar y Emitir Voto
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingBallot(false)}
                  disabled={submittingVote}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Verifiable Receipt with QR */}
      {step === 3 && receipt && (
        <div className="rounded-2xl border border-emerald-500/40 bg-slate-900/70 p-6 space-y-6">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-3 text-2xl font-bold text-white">
              ¡Voto registrado con éxito!
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Tu participación quedó sellada en el registro público inmutable de{" "}
              <span className="text-slate-200">{receipt.electionTitle}</span>.
            </p>
          </div>

          {/* QR Code */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-950/70 p-6">
            <div className="rounded-xl bg-white p-4 shadow-lg">
              <QRCodeSVG
                value={receipt.explorerUrl}
                size={180}
                level="M"
                includeMargin={false}
              />
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Escanea este código QR para auditar tu comprobante en Solana
              Explorer
            </p>
          </div>

          {/* Transaction Hash */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Código de comprobante (Tx Hash)
              </span>
              <button
                type="button"
                onClick={handleCopyTxHash}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                {copiedHash ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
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
            <p className="break-all font-mono text-xs text-emerald-300">
              {receipt.txHash}
            </p>
            <p className="text-xs text-slate-500">
              Fecha de registro:{" "}
              {new Date(receipt.votedAt).toLocaleString("es-EC", {
                dateStyle: "medium",
                timeStyle: "medium",
              })}
            </p>
          </div>

          {/* Actions */}
          <div className="grid gap-3 sm:grid-cols-2">
            <a
              href={receipt.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              <ExternalLink className="h-4 w-4" />
              Verificar en Solana Explorer
            </a>
            <Link
              href="/results"
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              <BarChart3 className="h-4 w-4" />
              Ver Resultados en Vivo
            </Link>
          </div>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={handleResetForNewVoter}
              className="text-xs font-medium text-slate-400 underline-offset-4 hover:text-white hover:underline"
            >
              Registrar otro votante en este dispositivo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
