import Link from "next/link";
import { Vote } from "lucide-react";

export default function VotePlaceholderPage() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
      <Vote className="mx-auto h-10 w-10 text-violet-400" />
      <h1 className="mt-4 text-xl font-bold text-white">
        Portal del Votante (/vote)
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        El flujo ciudadano sin billetera (cédula + OTP, boleta electoral y
        recibo QR patrocinado por Fee Payer) se integra en la rama{" "}
        <code className="text-slate-200">feat/web-voter-portal</code>.
      </p>
      <div className="mt-6">
        <Link
          href="/results"
          className="inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
        >
          Ver Tablero de Resultados (/results)
        </Link>
      </div>
    </div>
  );
}
