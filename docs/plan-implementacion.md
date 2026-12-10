# Plan de Implementación y Despliegue en Solana Devnet — Grupo 2

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Equipo (2 personas):** Daniel Haro y Ronald Gómez  
**Referencia base:** Documentación del Anteproyecto (Presentación 1) en `docs/anteproyecto/`

---

## 1. Resumen y Requisitos del Entorno

El objetivo de este plan es llevar a código y desplegar en **Solana Devnet** (con infraestructura de costo **\$0**) toda la arquitectura presentada en el anteproyecto:

1. **Smart Contract (Rust + Anchor):** Gobernanza multifirma $M$-de-$N$, ciclo electoral (`Draft` / `Active` / `Paused` / `Finalized`), verificación de elegibilidad mediante `Merkle Proof` (`SHA-256`), control temporal con sysvar `Clock`, y bloqueo criptográfico de doble voto mediante PDAs determinísticas `VoteReceipt`.
2. **Backend Electoral (Node.js + TypeScript + PostgreSQL):** Padrón ciudadano off-chain (sin exponer cédulas en la blockchain), derivación de `voter_hash`, motor de Árbol de Merkle y servicio **Fee Payer (Relayer)** para voto sin gas (**0 SOL** para el ciudadano).
3. **Frontend dApp Web (Next.js + TypeScript + Tailwind CSS):** Panel del Consejo Electoral (`/admin` con Phantom/Solflare), Portal del Votante (`/vote` sin wallet, con recibo QR) y Tablero Público de Transparencia (`/results`).
4. **Despliegue y Seguridad:** Pruebas automatizadas en Localnet (`solana-test-validator`), despliegue del contrato en **Solana Devnet**, transferencia de `Upgrade Authority` a cuenta multifirma (**Squads v4 Devnet**) y despliegue en nube gratuita (Supabase/Neon + Render/Railway/Fly.io + Vercel/Cloudflare Pages).

### Estado verificado del entorno local

Verificación realizada en el equipo de desarrollo (`Linux`):

| Herramienta | Estado | Versión / Ruta observada | Acción requerida |
|---|---|---|---|
| **Rust (`rustc`)** | Instalado | `rustc 1.100.1` | Ninguna |
| **Cargo** | Instalado | `cargo 1.100.1` | Ninguna |
| **Node.js** | Instalado | `v24.23.0` | Ninguna |
| **npm** | Instalado | `11.21.3` | Ninguna |
| **Docker** | Instalado | `Docker version 29.10.1` | Ninguna |
| **Git** | Instalado | `git version 2.56.1` | Ninguna |
| **Solana CLI (`solana`)** | Instalado | `solana-cli 4.4.2` (Agave) | Ninguna |
| **Anchor CLI (`anchor`)** | Instalado | `anchor-cli 1.2.2` (`avm`) | Ninguna |

---

## 2. Estructura del Monorepo

Se utilizará una estructura de monorepo para que ambos integrantes trabajen en paralelo compartiendo el **IDL** de Anchor, tipos TypeScript y vectores de prueba Merkle sin duplicar lógica:

```text
Blockchain-Sistema-Electoral/
├── docs/
│   ├── anteproyecto/              # Documentación y presentación 1
│   └── plan-implementacion.md     # Este plan de implementación
├── programs/
│   └── electoral-system/          # Smart Contract en Rust + Anchor
│       ├── Cargo.toml
│       └── src/
│           ├── lib.rs             # Entrypoint e instrucciones
│           ├── state.rs           # Cuentas PDA (5 estructuras)
│           ├── errors.rs          # Errores personalizados
│           ├── events.rs          # Eventos on-chain
│           └── merkle.rs          # Verificación SHA-256 on-chain
├── tests/                         # Suite de pruebas Anchor (TypeScript / Localnet)
├── packages/
│   └── shared/                    # IDL generado, tipos TS y vectores Merkle JSON
├── apps/
│   ├── api/                       # Backend Node.js + TS (Express/Fastify)
│   │   ├── Dockerfile
│   │   └── src/
│   │       ├── db/                # Migraciones y seed PostgreSQL
│   │       ├── merkle/            # Motor de Árbol de Merkle SHA-256
│   │       ├── relayer/           # Construcción y firma Fee Payer
│   │       └── routes/            # Endpoints REST (/auth, /elections, /vote, /health)
│   └── web/                       # dApp Next.js + TS + Tailwind CSS
│       └── src/app/
│           ├── admin/             # Panel de Gobernanza Multifirma (Phantom/Solflare)
│           ├── vote/              # Portal de Votación sin wallet + Recibo QR
│           └── results/           # Tablero de Transparencia en tiempo real
├── infra/
│   └── docker-compose.yml         # PostgreSQL + Backend local para desarrollo
├── .github/
│   └── workflows/                 # CI (anchor test, lint y build API/Web)
├── Anchor.toml
└── package.json
```

---

## 3. División de Trabajo (2 Personas en Paralelo)

La distribución sigue exactamente los módulos defendidos en la Presentación 1:

| Integrante | Track Principal | Responsabilidades y Entregables |
|---|---|---|
| **Daniel Haro** | **On-Chain + Gobernanza + Transparencia** | • Implementación del programa Rust/Anchor (`MultisigConfig`, `Proposal`, `Election`, `Candidate`, `VoteReceipt`).<br>• Módulo de verificación `Merkle Proof` on-chain en Rust.<br>• Suite completa de pruebas en Localnet (`anchor test`, flujos positivos y negativos).<br>• Compilación y despliegue del contrato a **Solana Devnet** + gestión de `Upgrade Authority` (Squads v4 Devnet).<br>• Frontend `/admin` (integración `@solana/wallet-adapter` con Phantom/Solflare) y `/results` (tablero público conectado a RPC Devnet y Solana Explorer). |
| **Ronald Gómez** | **Off-Chain + Portal Votante + DevOps** | • Esquema PostgreSQL (`elections_offchain`, `voters`, `auth_audit_logs`) y script `seed` de padrón de prueba.<br>• API REST Node.js + TypeScript (autenticación cédula + OTP simulado).<br>• Motor de Árbol de Merkle en TypeScript (`voter_hash`, `merkle_root`, `merkle_proof`).<br>• Servicio **Fee Payer (Relayer)** con construcción segura de `cast_vote` en servidor.<br>• Frontend `/vote` (sin fricción cripto, 0 SOL, boleta electoral y recibo verificable con QR + `Tx Hash`).<br>• `Dockerfile`, `docker-compose.yml`, GitHub Actions CI y despliegue en nube gratuita (Supabase/Neon, Render/Railway/Fly.io, Vercel/Cloudflare Pages). |

---

## 4. Flujo de Trabajo en Git (Ramas y Pull Requests)

> **Regla de oro:** Ningún cambio (código, documentación, infraestructura o correcciones) se sube directo a `main`. Toda tarea se desarrolla en una rama dedicada y se integra mediante **Pull Request (PR)** revisado por el otro integrante.

### 4.1 Convención de ramas

Coherente con los PRs previos del repositorio (`#1 docs/anteproyecto`, `#2 docs/presentacion-anteproyecto`):

| Prefijo | Uso | Ejemplo |
|---|---|---|
| `docs/<tema>` | Documentación y planes | `docs/plan-implementacion` |
| `chore/<tema>` / `infra/<tema>` | Setup de monorepo, Docker, CI/CD, nube | `chore/monorepo-setup`, `infra/cloud-deploy-ci` |
| `feat/sc-<modulo>` | Smart Contract Rust / Anchor y tests | `feat/sc-multisig`, `feat/sc-voting-merkle` |
| `feat/api-<modulo>` | Backend Node.js, PostgreSQL, Merkle, Fee Payer | `feat/api-db-merkle`, `feat/api-relayer` |
| `feat/web-<modulo>` | Frontend Next.js (`/admin`, `/vote`, `/results`) | `feat/web-admin-results`, `feat/web-voter-portal` |
| `fix/<tema>` | Correcciones puntuales o bugs encontrados en QA | `fix/merkle-proof-encoding` |

### 4.2 Convención de commits (Conventional Commits)

Usar mensajes claros con prefijo estándar:
- `docs:` documentación
- `feat:` nueva funcionalidad
- `fix:` corrección de error
- `test:` pruebas unitarias o de integración
- `chore:` configuración, dependencias o mantenimiento
- `ci:` workflows de GitHub Actions

### 4.3 Flujo obligatorio por tarea

1. Sincronizar `main`: `git checkout main && git pull origin main`
2. Crear rama desde `main`: `git checkout -b <prefijo>/<tema>`
3. Implementar y validar localmente (`cargo test`, `anchor test`, tests/build de `apps/api` y `apps/web`)
4. Subir rama: `git push -u origin <prefijo>/<tema>`
5. Abrir **Pull Request** hacia `main` incluyendo resumen del cambio y evidencia de pruebas ejecutadas
6. **Revisión cruzada (Daniel ↔ Ronald)** + checks de CI en verde → Merge a `main` (preferiblemente *Squash and merge* o *Merge commit* limpio) y eliminar la rama cerrada

### 4.4 Mapa de ramas sugeridas por fase y responsable

| Fase | Rama sugerida | Responsable | Alcance |
|---|---|---|---|
| **Fase 0** | `docs/plan-implementacion` | Daniel / Ronald | Documento oficial del plan de implementación |
| **Fase 0** | `chore/monorepo-setup` | Ambos | Monorepo base, `Anchor.toml`, `docker-compose.yml` y `packages/shared/merkle-vectors.json` |
| **Fase 1** | `feat/sc-multisig` | Daniel | PDAs `MultisigConfig` y `Proposal` + instrucciones multifirma |
| **Fase 1** | `feat/sc-voting-merkle` | Daniel | `Election`, `Candidate`, `VoteReceipt`, Merkle on-chain y suite `anchor test` |
| **Fase 1** | `feat/api-db-merkle` | Ronald | Migraciones PostgreSQL, seed padrón y Motor Merkle TS |
| **Fase 1** | `feat/api-relayer` | Ronald | Auth cédula + OTP, `POST /api/vote/relay` (Fee Payer) y `Dockerfile` |
| **Fase 2** | `feat/devnet-deploy` | Ambos | Despliegue inicial en Devnet, publicación de IDL y prueba E2E API |
| **Fase 3** | `feat/web-admin-results` | Daniel | Panel Consejo (`/admin`) y Tablero Público (`/results`) |
| **Fase 3** | `feat/web-voter-portal` | Ronald | Portal Votante (`/vote`) con boleta y recibo QR |
| **Fase 4** | `infra/cloud-deploy-ci` | Ronald / Ambos | GitHub Actions CI, nube \$0 y transferencia de `Upgrade Authority` |

---

## 5. Contratos Técnicos Compartidos (a congelar en Fase 0)

Antes de implementar módulos en paralelo, ambos integrantes congelarán en `packages/shared/` los siguientes contratos para evitar incompatibilidades entre Rust, Backend y Frontend.

### 5.1 Especificación Exacta del Árbol de Merkle (`SHA-256`)

1. **Identificador determinístico del votante (`voter_hash`, 32 bytes):**
   ```text
   voter_hash = SHA256(utf8(documento_normalizado + ":" + election_salt))
   ```
   - `documento_normalizado`: cédula/DNI sin espacios ni guiones, en formato consistente.
   - `election_salt`: secreto por elección almacenado en PostgreSQL/variables off-chain (`ELECTION_HASH_SALT` o por elección). Nunca se sube la cédula a Solana.
2. **Construcción de nodos internos (pares ordenados lexicográficamente):**
   ```text
   parent = SHA256(min(a, b) || max(a, b))
   ```
   - Comparar los dos arreglos de 32 bytes (`a` y `b`) byte a byte; concatenar primero el menor y luego el mayor antes de aplicar `SHA-256`.
   - **Ventaja:** elimina la necesidad de enviar flags de dirección (`is_left`) en el `merkle_proof`, reduciendo el tamaño de la transacción en Solana y simplificando la verificación en Rust.
   - Si en un nivel hay número impar de nodos, el último nodo se duplica o promueve de forma idéntica en Rust y TypeScript (se documentará con un vector JSON fijo).
3. **Vectores de prueba compartidos:**
   - Guardar `packages/shared/merkle-vectors.json` con entradas conocidas (`documento`, `salt`, `voter_hash`, `merkle_root`, `merkle_proof`) validado tanto por `cargo test` como por los tests de `apps/api`.

### 5.2 Modelo de Datos e Instrucciones On-Chain (Anchor)

#### Cuentas de Estado (PDAs)

| Cuenta PDA | Semillas (Seeds) | Campos Principales |
|---|---|---|
| `MultisigConfig` | `[b"multisig"]` | `members: Vec<Pubkey>` (hasta $N$ firmantes), `threshold: u8` ($M$), `proposal_count: u64`, `bump: u8`. |
| `Proposal` | `[b"proposal", proposal_id.to_le_bytes()]` | `id: u64`, `proposer: Pubkey`, `action: ProposalAction` (`CreateAndOpenElection`, `FinalizeElection`, `PauseElection`, `UpdateMembers`), `approvals: Vec<Pubkey>`, `status: ProposalStatus` (`Pending`, `Approved`, `Executed`, `Expired`), `expires_at: i64`, `payload`, `bump: u8`. |
| `Election` | `[b"election", election_id.to_le_bytes()]` | `id: u64`, `title: String`, `start_ts: i64`, `end_ts: i64`, `merkle_root: [u8; 32]`, `status: ElectionStatus` (`Active`, `Paused`, `Finalized`), `candidate_count: u8`, `total_votes: u64`, `bump: u8`. |
| `Candidate` | `[b"candidate", election_id.to_le_bytes(), [candidate_id]]` | `election_id: u64`, `candidate_id: u8`, `name: String`, `votes: u64`, `bump: u8`. |
| `VoteReceipt` | `[b"vote", election_id.to_le_bytes(), voter_hash]` | `election_id: u64`, `voter_hash: [u8; 32]`, `voted_at: i64`, `bump: u8`. *(Su sola existencia impide el doble voto).* |

#### Instrucciones, Errores y Eventos

- **Instrucciones:**
  1. `initialize_multisig(members, threshold)`: inicializa `MultisigConfig` ($M \ge 1$, $M \le N$).
  2. `create_proposal(action, payload, expires_at)`: valida que el firmante esté en `MultisigConfig`; crea `Proposal` en estado `Pending` con `1 / M` firmas.
  3. `approve_proposal()`: valida que el firmante pertenezca a `MultisigConfig`, que no haya aprobado antes y que `Clock::get()?.unix_timestamp <= expires_at`. Si `approvals.len() >= threshold`, cambia a `Approved`.
  4. `execute_create_election(election_id, title, start_ts, end_ts, merkle_root, candidates)`: ejecuta una propuesta `Approved` de tipo `CreateAndOpenElection`, creando `Election` (en estado `Active`) y las cuentas `Candidate` con `votes = 0`. *(En `/admin`, cuando el último firmante completa $M$, la UI puede empaquetar `approve_proposal` + `execute_create_election` en una sola transacción).*
  5. `cast_vote(election_id, candidate_id, voter_hash, merkle_proof)`: ejecuta las **3 validaciones atómicas**:
     - Elección en estado `Active` y `start_ts <= Clock::unix_timestamp <= end_ts`.
     - Verificación `SHA-256` de `merkle_proof` + `voter_hash` igual a `Election.merkle_root`.
     - Creación única (`init`) de la PDA `VoteReceipt` e incremento seguro (`checked_add(1)`) de `Candidate.votes` y `Election.total_votes`.
  6. `execute_finalize_election(election_id)`: ejecuta una propuesta `Approved` de tipo `FinalizeElection` para sellar la elección en estado `Finalized`.

- **Códigos de error personalizados:**
  - `UnauthorizedSigner`
  - `InvalidOrDuplicateApproval`
  - `ProposalExpired`
  - `ElectionNotActive`
  - `InvalidMerkleProof`
  - `AlreadyVoted`

- **Eventos on-chain:**
  - `ProposalCreated`, `ProposalApproved`, `ElectionOpened`, `VoteCast`, `ElectionFinalized`.

### 5.3 Contrato de API REST Off-Chain y Variables de Entorno

#### Endpoints REST (`apps/api`)

| Método y Ruta | Consumidor | Propósito | Payload / Respuesta Clave |
|---|---|---|---|
| `POST /api/elections/:id/merkle-root` | `/admin` (Consejo) | Calcula el `merkle_root` a partir del padrón habilitado en PostgreSQL para esa elección. | Req: `{ electionId }` → Res: `{ merkleRoot, totalVoters }` |
| `POST /api/auth/verify` | `/vote` (Votante) | Valida cédula y OTP simulado contra PostgreSQL; retorna sesión temporal y estado de habilitación. | Req: `{ electionId, documentId, otp }` → Res: `{ sessionToken, eligible, maskedName }` |
| `POST /api/vote/relay` | `/vote` (Votante) | Valida `sessionToken`, deriva `voter_hash` y `merkle_proof`, construye la instrucción `cast_vote` en el servidor, firma como **Fee Payer** y envía a Devnet. | Req: `{ electionId, candidateId, sessionToken }` → Res: `{ txHash, explorerUrl, votedAt }` |
| `GET /health` | Monitoreo / CI | Verifica conectividad con PostgreSQL, RPC de Devnet y saldo en SOL de la cuenta Fee Payer. | Res: `{ status, dbOk, rpcOk, feePayerBalanceSol }` |

#### Variables de entorno (fuera de Git)

- **Backend (`apps/api`):**
  - `DATABASE_URL` (conexión SSL/TLS a PostgreSQL en Supabase/Neon)
  - `SOLANA_RPC_URL` (endpoint Devnet de Helius o `https://api.devnet.solana.com`)
  - `PROGRAM_ID` (dirección del programa desplegado en Devnet)
  - `FEE_PAYER_SECRET_KEY` (clave privada JSON/Base58 de la cuenta patrocinadora de gas)
  - `ELECTION_HASH_SALT` (sal criptográfica para derivar `voter_hash`)
  - `JWT_SESSION_SECRET` (firma de sesiones temporales de votación)
- **Frontend (`apps/web`):**
  - `NEXT_PUBLIC_SOLANA_NETWORK=devnet`
  - `SOLANA_RPC_URL` *(solo servidor, proxied vía `/api/rpc` para no exponer API keys al navegador)*
  - `NEXT_PUBLIC_PROGRAM_ID`
  - `NEXT_PUBLIC_API_URL`

---

## 6. Cronograma por Fases (Fases 0 a 4)

### Fase 0 — Setup y Congelación de Contratos (1–2 días) · *Ambos*

- [ ] **Ambos:** Configurar reglas de protección de rama en GitHub para `main` (requerir Pull Request, al menos 1 aprobación y checks de estado antes de fusionar).
- [x] **Ambos:** Instalar Solana CLI (`agave-install`) y Anchor CLI (`avm`), verificar `solana --version` y `anchor --version`.
- [x] **Ambos:** Configurar monorepo (`anchor init`, `apps/api`, `apps/web`, `packages/shared`, `infra/docker-compose.yml`).
- [ ] **Daniel:** Crear 3 wallets de prueba en Phantom/Solflare en modo **Solana Devnet** (Consejo Electoral 2-de-3), keypair de despliegue y cuenta de prueba en **Helius (Devnet RPC)**.
- [x] **Ronald:** Crear keypair del **Fee Payer**, obtener SOL de prueba en Devnet (`solana airdrop` / `faucet.solana.com`) y levantar PostgreSQL local con Docker Compose.
- [x] **Ambos:** Definir y aprobar `packages/shared/merkle-vectors.json` y el esquema inicial de endpoints REST.

### Fase 1 — Desarrollo Núcleo On-Chain y Off-Chain en Paralelo (4–6 días)

#### Track Daniel — Smart Contract Electoral (Localnet)
- [x] Implementar las 5 cuentas PDA en `state.rs` con cálculo explícito de espacio (`InitSpace`).
- [x] Implementar `initialize_multisig`, `create_proposal`, `approve_proposal`, `execute_create_election` y `execute_finalize_election`.
- [x] Implementar `cast_vote` con las 3 validaciones atómicas (`ElectionNotActive`, `InvalidMerkleProof`, `AlreadyVoted`) y verificación Merkle en `merkle.rs`.
- [x] Agregar pruebas unitarias en Rust (`cargo test`) validando `merkle-vectors.json`.
- [x] Implementar suite `anchor test` en TypeScript cubriendo:
  - [x] CU1 feliz: creación de propuesta (`1/2`), aprobación de segundo firmante (`2/2`) y apertura de elección.
  - [x] CU1 errores: firmante externo (`UnauthorizedSigner`), firma duplicada (`InvalidOrDuplicateApproval`), propuesta expirada (`ProposalExpired`).
  - [x] CU2 feliz: voto con `Fee Payer` distinto al votante, verificación de `VoteReceipt` y conteo en `Candidate`.
  - [x] CU2 errores: doble voto (`AlreadyVoted`), prueba alterada (`InvalidMerkleProof`), voto fuera de horario o elección finalizada (`ElectionNotActive`).

#### Track Ronald — Backend Electoral + PostgreSQL
- [x] Crear migraciones PostgreSQL (`elections_offchain`, `voters`, `auth_audit_logs`) y script `seed` con 20–50 ciudadanos ficticios (habilitados y no habilitados).
- [x] Implementar motor de Árbol de Merkle en TypeScript y validar coincidencia exacta contra `packages/shared/merkle-vectors.json`.
- [x] Implementar autenticación por cédula + OTP simulado (`POST /api/auth/verify`).
- [x] Implementar endpoint `POST /api/elections/:id/merkle-root`.
- [x] Implementar servicio **Fee Payer (Relayer)** en `POST /api/vote/relay` construyendo `cast_vote` en el backend (sin aceptar transacciones arbitrarias del cliente) y endpoint `GET /health`.
- [x] Crear `Dockerfile` reproducible y validar arranque completo con `docker-compose.yml`.

### Fase 2 — Despliegue del Contrato en Solana Devnet e Integración (2 días) · *Ambos*

- [x] **Daniel:** Ejecutar `anchor build` y `anchor deploy --provider.cluster devnet` obteniendo el `Program ID` oficial.
- [x] **Daniel:** Publicar `idl.json` y tipos generados en `packages/shared/` para consumo de `apps/api` y `apps/web`.
- [x] **Daniel:** Inicializar `MultisigConfig` en Devnet con las 3 wallets reales (Phantom/Solflare) y umbral 2-de-3.
- [x] **Ronald:** Conectar `apps/api` contra Devnet (`PROGRAM_ID` + `SOLANA_RPC_URL` + `FEE_PAYER_SECRET_KEY` fondeado) y ejecutar prueba E2E por API verificando las cuentas y transacciones en `https://explorer.solana.com/?cluster=devnet`.

#### Registro de Despliegue en Solana Devnet

| Recurso | Valor / Dirección |
|---|---|
| **Program ID (`electoral_system`)** | `5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ` |
| **ProgramData Address** | `63Hm6UHpF1oSBcCrQ9fuEL3VdbnKjbds7tp38PemrfVN` |
| **IDL Metadata Account** | `3jEBzfaBqjrYY69m5quoBHyNikAfxpcZwM2YBj1Whjjk` |
| **Upgrade Authority (Squads v4 Vault)** | `7hD6xxkd3WctUFrbQ1X9SgPhNEZebU4fvgS8nfoMM6vB` (umbral `2-de-3` en [Squads v4 Devnet](https://devnet.squads.so/squads/7hD6xxkd3WctUFrbQ1X9SgPhNEZebU4fvgS8nfoMM6vB/home)) |
| **Squads v4 Multisig PDA** | `2aJVPjRdaPWMFVeNBKB6W4BeyGYyRZph5nz7zALd2Sca` ([Tx Creación](https://explorer.solana.com/tx/3ZX9MNQkbXBSsSZ8HRwyWyrhA47Mr8nNywVwgEwZjsnyTsnt5asP84u4cHxFxEx6Kw4BRiMYdtYskNXsDsqiwun3?cluster=devnet)) |
| **Tx Transferencia Upgrade Authority** | [`5qrdXcnDb...faxvU1nucX`](https://explorer.solana.com/tx/5qrdXcnDb9tbCF5ryfRH95me6yMe66h4tKXykHoeMqf9B9kMj35SH2VnjkFRn5zj55ZaoK6ePJU7dUFaxvU1nucX?cluster=devnet) |
| **Solana Explorer (Devnet)** | `https://explorer.solana.com/address/5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ?cluster=devnet` |
| **`MultisigConfig` PDA** | `53mWX76hd6eJSJzT6yRpiKpbBDGSNLBjUs38wLBeqJaW` (umbral `2-de-3`) |
| **Tx Inicialización Multisig** | [`4Bq8RMDvV...2cxZz9LQ`](https://explorer.solana.com/tx/4Bq8RMDvV9bH6FhHzmjcsGTTwDrn21btk2vw8obGdLiSQEyqbPXDuP1RsTNxLSiPvuCLqXFFMU7XNSZL2cxZz9LQ?cluster=devnet) |
| **Consejo — Miembro 1 (Daniel)** | `P1yymghm9kFQLSsVP6NdsMCkSxhxKL7WCJNNWaJdzk1` |
| **Consejo — Miembro 2 (Daniel subcuenta)** | `5cp2qhG3UpwPBff28HpdR56BLt8WzFbCWSAt2ZAYH6kw` |
| **Consejo — Miembro 3 (Ronald)** | `6jjn22MfZ3rJfQy6GPdue4XSN4KjxEuXkBzEVcqGGU4N` |
| **Fee Payer / Relayer (Devnet)** | `6A8TG4n7RNChmTaD3Qrma4zteuYmZ4yTTh5BJZmGQ9Zo` (fondeado con 10 SOL Devnet) |
| **Backend API (Render)** | `https://electoral-api-19jp.onrender.com` (`/health` verificado) |
| **Frontend Web (Vercel)** | `https://blockchain-sistema-electoral.vercel.app` (despliegue continuo desde `main`) |
| **Base de Datos (Neon PostgreSQL)** | Padrón sembrado: 30 ciudadanos (25 habilitados + 5 no habilitados, elección `#1`) |
| **Merkle Root Padrón `#1`** | `ffcb852e2ed52cb5d5531134099ae76a46cb9ba686216cdb51fcf274d9252638` |

### Fase 3 — Frontend dApp Web en Next.js (4–5 días)

#### Track Daniel — `/admin` y `/results`
- [x] Configurar `@solana/wallet-adapter` (Phantom y Solflare en modo Devnet) en Next.js.
- [x] Construir `/admin`:
  - [x] Vista del estado de `MultisigConfig` (firmantes $N$ y umbral $M$).
  - [x] Formulario de nueva elección (título, fechas `start_ts`/`end_ts`, candidatos y obtención de `merkle_root` vía API).
  - [x] Bandeja de propuestas pendientes con barra de firmas (`1/2`, `2/2`), botón **Aprobar** y ejecución de `create_and_open_election` / `finalize_election`.
- [x] Construir `/results` (solo lectura vía RPC Devnet, sin wallet):
  - [x] Estado actual de la elección, conteo en vivo por candidato, total de votos, `merkle_root` y enlaces directos a Solana Explorer.

#### Track Ronald — `/vote`
- [x] Construir `/vote` **sin botón de wallet ni referencias a SOL**:
  - [x] Paso 1: Ingreso de cédula + OTP contra `POST /api/auth/verify`.
  - [x] Paso 2: Boleta electoral con candidatos leídos desde la PDA `Candidate` en Devnet y confirmación de voto.
  - [x] Paso 3: Envío a `POST /api/vote/relay` y pantalla de **Recibo Verificable** con **código QR**, `Tx Hash` y enlace directo a Solana Explorer (`?cluster=devnet`).
  - [x] Manejo amigable de errores on-chain (`AlreadyVoted`, `ElectionNotActive`, ciudadano no habilitado).

### Fase 4 — Despliegue en Nube (\$0), Seguridad y Ensayo Final (2–3 días) · *Ambos*

- [x] **Ronald:** Aprovisionar PostgreSQL en **Supabase** o **Neon** (SSL/TLS), correr migraciones y cargar padrón de prueba.
- [x] **Ronald:** Desplegar contenedor `apps/api` en **Render**, **Railway** o **Fly.io** inyectando variables de entorno seguras y verificar `GET /health`.
- [x] **Ronald:** Configurar GitHub Actions CI (tests Anchor, lint/build de `apps/api` y `apps/web`).
- [x] **Daniel / Ronald:** Desplegar `apps/web` en **Vercel** o **Cloudflare Pages** con despliegue continuo desde `main` y variables `NEXT_PUBLIC_*`.
- [x] **Daniel:** Una vez congelado y probado el contrato definitivo, transferir la `Upgrade Authority` del programa en Devnet (`solana program set-upgrade-authority`) a una cuenta multifirma en **Squads v4 (Devnet)** controlada por las mismas 3 wallets del Consejo.
- [ ] **Ambos:** Ejecutar ensayo completo del guion de demostración en vivo (Sección 8).

---

## 7. Riesgos Técnicos y Mitigaciones

| Riesgo | Impacto | Mitigación Concreta |
|---|---|---|
| **Límite de tamaño de transacción en Solana (1232 bytes)** | Falla al crear elección con muchos candidatos o enviar `merkle_proof` muy largo. | Limitar las elecciones de demostración a **5–8 candidatos** por boleta (o crear candidatos en instrucciones separadas si crece) y mantener el árbol de Merkle en profundidad acotada (hasta 16–20 niveles cabe dentro del límite). |
| **Inconsistencia de hashes Merkle entre Rust y TypeScript** | Todo voto fallaría con `InvalidMerkleProof`. | Usar pares ordenados lexicográficamente (`min(a,b) \|\| max(a,b)`) y validar desde el Día 1 el mismo archivo `packages/shared/merkle-vectors.json` en `cargo test` y en `apps/api`. |
| **Abuso o drenado de fondos del `Fee Payer`** | Un atacante podría enviar transacciones arbitrarias para que el servidor pague su gas. | El endpoint `POST /api/vote/relay` **nunca** acepta transacciones pre-armadas ni bytes opacos del cliente; siempre construye en el servidor exclusivamente la instrucción `cast_vote` hacia el `PROGRAM_ID` oficial tras validar la sesión OTP. |
| **Rate-limits o caídas del faucet / RPC público de Devnet** | Retrasos durante el desarrollo o fallo en la demo en vivo. | Usar un RPC dedicado gratuito (**Helius Devnet**) en `SOLANA_RPC_URL` y `NEXT_PUBLIC_RPC_URL`, fondear previamente las cuentas de prueba con margen suficiente y revisar `/health` antes de la presentación. |
| **Ventanas horarias rígidas durante la sustentación** | Imposibilidad de demostrar apertura, votación y cierre en 10–15 minutos. | Permitir configurar fechas/horas cortas desde `/admin` (ej. elecciones con duración de 5–10 minutos) y validar el reloj on-chain (`Clock`) antes de abrir la demostración. |

---

## 8. Checklist de Validación E2E para la Demostración (Devnet + Solana Explorer)

Antes de la entrega final, ambos integrantes deben verificar en vivo todos estos escenarios sobre la aplicación desplegada en **Solana Devnet**:

### Caso de Uso 1 — Gobernanza Multifirma ($M$-de-$N$) y Apertura
- [ ] **Propuesta válida:** Miembro 1 conecta **Phantom** en `/admin`, obtiene el `Merkle Root` del padrón, crea propuesta `create_proposal` → PDA `Proposal` en estado `Pending (1/2)`.
- [ ] **Firmante no autorizado (negativo):** Una wallet ajena al Consejo intenta aprobar → transacción rechazada on-chain con `UnauthorizedSigner`.
- [ ] **Aprobación y apertura:** Miembro 2 conecta **Solflare** en `/admin` y aprueba → al alcanzar `2/2`, se ejecuta `create_and_open_election`, la elección pasa a `Active` y los candidatos quedan visibles en `/vote`, `/results` y **Solana Explorer**.

### Caso de Uso 2 — Voto sin Gas (0 SOL), Anti-Doble Voto y Cierre
- [ ] **Ciudadano no habilitado (negativo):** Ingreso con cédula fuera del padrón en `/vote` → acceso denegado por el servicio de identidad (sin tocar Solana).
- [ ] **Emisión de voto sin wallet:** Ciudadano habilitado ingresa cédula + OTP en `/vote`, selecciona candidato y confirma → el **Fee Payer** paga el gas en segundo plano, Solana valida horario + `Merkle Proof` + unicidad de `VoteReceipt`, devuelve recibo con **código QR** y `Tx Hash` verificable en **Solana Explorer**, y `/results` actualiza el conteo en vivo.
- [ ] **Intento de doble voto (negativo):** El mismo ciudadano intenta votar por segunda vez → bloqueado on-chain con `AlreadyVoted` al existir ya la PDA `VoteReceipt`.
- [ ] **Cierre y sellado oficial:** Al finalizar la ventana horaria de prueba, Miembros 1 y 2 aprueban `finalize_election` en `/admin` → la elección pasa a `Finalized`, el conteo queda sellado y cualquier voto posterior es rechazado con `ElectionNotActive`.
