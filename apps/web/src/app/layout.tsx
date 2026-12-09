import type { Metadata } from "next";
import React from "react";
import "./globals.css";
import { SolanaProvider } from "@/components/SolanaProvider";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Sistema Electoral Solana — Gobernanza Multifirma",
  description:
    "Sistema de votación electoral sobre Solana Devnet con gobernanza multifirma M-de-N, Merkle Proof y voto sin gas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased">
        <SolanaProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        </SolanaProvider>
      </body>
    </html>
  );
}
