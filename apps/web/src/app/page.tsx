import Link from "next/link";
import { BarChart3, ExternalLink, KeyRound, Vote } from "lucide-react";
import { explorerAddressUrl, PROGRAM_ID } from "@/lib/solana";

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-8">
        <div className="max-w-3xl space-y-4">
          <span className="inline-block rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
            Solana Devnet · Anchor Smart Contract
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Sistema de Votación Electoral con Gobernanza Multifirma
          </h1>
          <p className="text-slate-300">
            Ninguna autoridad individual controla las urnas: toda elección se
            abre y sella mediante aprobación multifirma <strong>M-de-N</strong>,
            el padrón se verifica on-chain con <strong>Merkle Proof (SHA-256)</strong>{" "}
            y el ciudadano vota con <strong>0 SOL</strong> gracias al servicio Fee
            Payer.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-slate-400">
            <span>Program ID:</span>
            <a
              href={explorerAddressUrl(PROGRAM_ID)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-blue-300 hover:border-blue-500"
            >
              {PROGRAM_ID.toBase58()}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        <Link
          href="/admin"
          className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-blue-500/60 hover:bg-slate-900"
        >
          <KeyRound className="h-8 w-8 text-blue-400" />
          <h2 className="mt-4 text-lg font-semibold text-white group-hover:text-blue-300">
            Panel del Consejo (/admin)
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Conecta Phantom o Solflare para crear propuestas, aprobar firmas
            multifirma (2-de-3), abrir elecciones y sellar el escrutinio.
          </p>
        </Link>

        <Link
          href="/results"
          className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-emerald-500/60 hover:bg-slate-900"
        >
          <BarChart3 className="h-8 w-8 text-emerald-400" />
          <h2 className="mt-4 text-lg font-semibold text-white group-hover:text-emerald-300">
            Tablero Público (/results)
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Auditoría en tiempo real sin wallet: consulta conteos por candidato,
            Merkle Root aprobado y enlaces directos a Solana Explorer.
          </p>
        </Link>

        <Link
          href="/vote"
          className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-violet-500/60 hover:bg-slate-900"
        >
          <Vote className="h-8 w-8 text-violet-400" />
          <h2 className="mt-4 text-lg font-semibold text-white group-hover:text-violet-300">
            Portal del Votante (/vote)
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Votación ciudadana sin billetera ni criptomonedas (0 SOL), con
            autenticación por cédula + OTP y recibo QR verificable.
          </p>
        </Link>
      </section>
    </div>
  );
}
