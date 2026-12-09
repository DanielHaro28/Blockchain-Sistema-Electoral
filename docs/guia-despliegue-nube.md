# Guía de Despliegue en Nube (\$0) — Grupo 2

Guía paso a paso para desplegar todos los componentes del **Sistema de Votación Electoral sobre Solana Devnet** con costo **\$0**.

---

## 1. Base de Datos PostgreSQL (Neon o Supabase)

1. Crea un proyecto gratuito en **Neon** (`https://neon.tech`) o **Supabase** (`https://supabase.com`).
2. Copia la cadena de conexión PostgreSQL con SSL (`DATABASE_URL`, terminada en `?sslmode=require`).
3. Ejecuta las migraciones y el padrón de prueba (30 ciudadanos: 25 habilitados + 5 no habilitados) desde tu terminal local:

```bash
DATABASE_URL="postgresql://...sslmode=require" npm --workspace @electoral/api run db:migrate
DATABASE_URL="postgresql://...sslmode=require" npm --workspace @electoral/api run db:seed
```

> **Merkle Root generado para la elección `#1`:** `ffcb852e2ed52cb5d5531134099ae76a46cb9ba686216cdb51fcf274d9252638`

---

## 2. Backend Electoral / Fee Payer Relayer (Render)

El repositorio incluye [render.yaml](../render.yaml) y [apps/api/Dockerfile](../apps/api/Dockerfile):

1. Entra a **Render** (`https://render.com`) → **New +** → **Blueprint** (o **Web Service** con Docker).
2. Conecta el repositorio `DanielHaro28/Blockchain-Sistema-Electoral` (rama `main`).
3. Configura las variables secretas en el panel de Render:
   - `DATABASE_URL`: cadena SSL de Neon/Supabase.
   - `DATABASE_SSL`: `true`
   - `AUTO_MIGRATE`: `true`
   - `SOLANA_RPC_URL`: `https://api.devnet.solana.com` (o tu URL gratuita de Helius Devnet).
   - `PROGRAM_ID`: `5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ`
   - `FEE_PAYER_SECRET_KEY`: contenido JSON de `~/.config/solana/fee-payer.json` (asegúrate de tener saldo en Devnet).
   - `ELECTION_HASH_SALT`: `demo-election-2026-salt`
   - `JWT_SESSION_SECRET`: cadena aleatoria segura de 64 caracteres hex.
   - `CORS_ORIGIN`: URL pública de tu frontend en Vercel (ej. `https://tu-app.vercel.app`).
4. Al finalizar el despliegue, verifica el estado en:
   ```text
   https://<tu-servicio>.onrender.com/health
   ```
   Debe responder `{"status":"ok","dbOk":true,"rpcOk":true,"feePayerBalanceSol":...}`.

---

## 3. Frontend dApp Web (Vercel)

1. Entra a **Vercel** (`https://vercel.com`) → **Add New Project** → importa `DanielHaro28/Blockchain-Sistema-Electoral`.
2. Configura **Root Directory** en `apps/web`.
3. Agrega las variables de entorno:
   - `NEXT_PUBLIC_SOLANA_NETWORK`: `devnet`
   - `SOLANA_RPC_URL`: `https://api.devnet.solana.com` (o Helius Devnet; es privada del servidor para `/api/rpc`).
   - `NEXT_PUBLIC_PROGRAM_ID`: `5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ`
   - `NEXT_PUBLIC_API_URL`: `https://<tu-servicio>.onrender.com`
4. Despliega y verifica:
   - `/admin` (Panel Consejo Multifirma)
   - `/vote` (Portal del Votante sin wallet + QR)
   - `/results` (Tablero Público de Transparencia)
