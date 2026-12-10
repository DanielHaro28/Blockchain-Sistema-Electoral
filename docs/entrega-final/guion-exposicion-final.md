# Guion de Exposición Final y Demostración en Vivo — Grupo 2

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Expositores:** **Daniel Haro** (Parte 1 · Slides 1–6) y **Ronald Gómez** (Parte 2 · Slides 7–12)  
**Duración sugerida:** 20 minutos totales (~12 min de slides + ~8 min de demostración en vivo y preguntas)  
**Aplicación en vivo:** `https://blockchain-sistema-electoral.vercel.app`  
**Backend API:** `https://electoral-api-19jp.onrender.com`  
**Program ID (Solana Devnet):** `5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ`

---

## 1. Distribución de Tiempo (20 minutos)

| Bloque | Tiempo | Diapositivas / Acción | Responsable |
|---|---:|---|---|
| **Parte 1 — On-Chain, Gobernanza y Seguridad** | 6.0 min | Slides 1 a 6 | **Daniel Haro** |
| **Parte 2 — Off-Chain, Portal Votante, Nube y CI/CD** | 6.0 min | Slides 7 a 10 y 12 | **Ronald Gómez** |
| **Demostración en Vivo (E2E sobre Solana Devnet)** | 6.0 min | Slide 11 + navegador en vivo | **Daniel** (CU1 `/admin`) + **Ronald** (CU2 `/vote` y `/results`) |
| **Cierre y Preguntas del Jurado** | 2.0 min | Slide 12 | **Ambos** |

---

## 2. Guion — Parte 1: Daniel Haro (Slides 1 a 6 · ~6 minutos)

### Slide 1 — Portada: Del Anteproyecto a Producción (0:00–0:50)
- **En pantalla:** Portada con tarjeta *Del Anteproyecto a Producción* (izquierda) y panel oscuro *Infraestructura Verificable Hoy* (derecha).
- **Qué decir:**
  - Saludar al jurado, presentar al **Grupo 2** (**Daniel Haro** y **Ronald Gómez**).
  - Enfatizar el salto clave respecto a la presentación 1: **todo lo que propusimos en el anteproyecto está hoy implementado, probado y desplegado en producción a costo \$0**.
  - Señalar el panel derecho: la dApp ya corre en **Vercel**, el backend y Relayer en **Render** conectado a **Neon PostgreSQL**, y el Smart Contract está vivo en **Solana Devnet** con `Program ID 5PQEtmQj...xtePWJ`, la multifirma `2-de-3` inicializada y el Fee Payer fondeado con **10 SOL**.
- **Transición:** *"Veamos cómo quedó integrada la arquitectura real que hoy está operando en la nube."*

### Slide 2 — Arquitectura Implementada en Producción (0:50–1:55)
- **En pantalla:** Diagrama SVG de las 3 bandas reales (Vercel → Render + Neon → Solana Devnet).
- **Qué decir:**
  - Recorrer de arriba hacia abajo:
    1. **Vercel (Next.js):** aloja tres módulos (`/admin` para el Consejo con Phantom/Solflare, `/vote` para el ciudadano sin wallet y `/results` solo lectura), más un **proxy `/api/rpc`** que oculta claves RPC y filtra métodos permitidos.
    2. **Render + Neon PostgreSQL (SSL/TLS):** resguarda el padrón privado fuera de la blockchain (`elections_offchain`, `voters`, `auth_audit_logs`), calcula el árbol de Merkle y opera el **Fee Payer Relayer** que firma y paga el gas de `cast_vote`.
    3. **Solana Devnet:** ejecuta el programa Rust/Anchor que administra las **5 PDAs** (`MultisigConfig`, `Proposal`, `Election`, `Candidate`, `VoteReceipt`).
- **Transición:** *"Entremos al detalle del Smart Contract que sostiene esta capa on-chain."*

### Slide 3 — Programa Electoral en Rust + Anchor 1.2.2 (1:55–3:05)
- **En pantalla:** Tarjeta izquierda (*7 Instrucciones y 5 Cuentas PDA*) y panel oscuro derecho (*3 Validaciones Atómicas en `cast_vote`*).
- **Qué decir:**
  - Explicar que el programa en `programs/electoral-system/` se estructuró modularmente en 5 archivos (`lib.rs`, `state.rs`, `merkle.rs`, `errors.rs`, `events.rs`) con cálculo explícito de espacio `InitSpace`.
  - Destacar los 3 pilares del contrato: gobernanza multifirma (`initialize_multisig`, `create_proposal`, `approve_proposal`), ciclo electoral (`execute_create_election`, `execute_pause_election`, `execute_finalize_election`) y sufragio (`cast_vote`).
  - Remarcar el panel derecho: cada llamada a `cast_vote` ejecuta **3 validaciones atómicas**:
    1. Ventana temporal con sysvar `Clock` (`ElectionNotActive`).
    2. Verificación `SHA-256` del `Merkle Proof` contra `Election.merkle_root` (`InvalidMerkleProof`).
    3. Creación única (`init`) de la PDA `VoteReceipt(["vote", election_id, voter_hash])` que hace físicamente imposible votar dos veces (`AlreadyVoted`).
- **Transición:** *"Este contrato no se quedó en local: ya está desplegado y auditable en Solana Devnet."*

### Slide 4 — Registro Oficial Desplegado en Solana Devnet (3:05–4:00)
- **En pantalla:** Tabla con `Program ID`, `ProgramData`, `IDL Metadata`, `MultisigConfig PDA`, transacción de inicialización, las 3 wallets del Consejo y el Fee Payer.
- **Qué decir:**
  - Mostrar las direcciones reales en Devnet: el `Program ID`, el IDL publicado on-chain y compartido en `packages/shared/`, y la PDA `MultisigConfig` (`53mWX76h...eqJaW`) ya inicializada con umbral **2-de-3** entre las wallets reales de Daniel y Ronald.
  - Señalar el cintillo inferior: una vez concluido el ensayo final, la `Upgrade Authority` del contrato se transfiere a **Squads v4 (Devnet)** para que ni siquiera el desarrollador pueda modificar el programa sin quórum del Consejo.
- **Transición:** *"Para operar esta gobernanza y dar transparencia al escrutinio, construimos `/admin` y `/results`."*

### Slide 5 — Panel del Consejo (`/admin`) y Resultados (`/results`) (4:00–5:00)
- **En pantalla:** Dos tarjetas: `/admin` (izquierda) y `/results` (derecha).
- **Qué decir:**
  - **`/admin` (Solo Consejo):** integra `@solana/wallet-adapter` (Phantom/Solflare), muestra el quórum `2-de-3`, solicita automáticamente el `Merkle Root` al backend en Render al crear una elección y permite aprobar/ejecutar propuestas con mensajes claros de errores Anchor.
  - **`/results` (Público, sin wallet):** consulta directamente Solana Devnet usando `fetchMultiple` determinístico por PDA (eliminando errores `429` de Devnet), actualiza conteos y porcentajes en vivo y enlaza cada PDA a **Solana Explorer**.
- **Transición:** *"Antes de pasar a la capa off-chain, veamos cómo verificamos la seguridad y calidad del código."*

### Slide 6 — Verificación Automatizada y Seguridad (5:00–6:00)
- **En pantalla:** 3 columnas numeradas (`01 cargo test`, `02 anchor test`, `03 Hardening Web y API`).
- **Qué decir:**
  - **01 `cargo test` (8/8):** valida `packages/shared/merkle-vectors.json` en Rust y prueba el rechazo de pruebas alteradas y ventanas expiradas.
  - **02 `anchor test` (Localnet):** prueba extremo a extremo CU1 y CU2, incluyendo los casos negativos (`UnauthorizedSigner`, firma duplicada, `AlreadyVoted`, `InvalidMerkleProof`, `ElectionNotActive`).
  - **03 Hardening:** proxy `/api/rpc` con allowlist, cabeceras HTTP de seguridad (CSP, `X-Frame-Options`) y `CORS_ORIGIN` restringido al dominio de Vercel.
- **Transición a Ronald Gómez:** *"Ahora mi compañero Ronald explicará cómo resolvimos la privacidad del padrón, el voto sin gas, el portal `/vote` y el despliegue completo en la nube."*

---

## 3. Guion — Parte 2: Ronald Gómez (Slides 7 a 10 · ~4.5 minutos)

### Slide 7 — PostgreSQL en Neon y Motor Merkle `SHA-256` (6:00–7:10)
- **En pantalla:** Tarjeta izquierda (*Neon PostgreSQL 16*) y panel oscuro derecho (*Árbol de Merkle Determinístico*).
- **Qué decir:**
  - Explicar que el padrón real reside **únicamente** en **Neon PostgreSQL (SSL/TLS)** en 3 tablas (`elections_offchain`, `voters` y `auth_audit_logs`): ninguna cédula ni nombre se sube jamás a Solana.
  - Al arrancar el contenedor en Render, `AUTO_MIGRATE` y `AUTO_SEED` aplican las migraciones y siembran de forma idempotente **30 ciudadanos de prueba** (25 habilitados + 5 no habilitados).
  - En el panel derecho destacar el contrato criptográfico compartido (`packages/shared/merkle-vectors.json`): tanto Rust como TypeScript usan exactamente la misma derivación `SHA256(cédula + ":" + salt)`, ordenamiento lexicográfico `min(a,b) || max(a,b)` y regla `promote` para niveles impares, generando el `Merkle Root` de 32 bytes (`ffcb852e...252638`).
- **Transición:** *"Veamos cómo nuestra API REST en Render conecta este padrón con Solana sin cobrarle un centavo al votante."*

### Slide 8 — API Electoral y Servicio Fee Payer en Render (7:10–8:20)
- **En pantalla:** Tabla con los 4 endpoints en vivo en `https://electoral-api-19jp.onrender.com` y cintillo de seguridad anti-drenado.
- **Qué decir:**
  - Recorrer los 4 endpoints: `/merkle-root` (para `/admin`), `/auth/verify` (cédula + OTP → JWT de 15 minutos + nombre enmascarado), `/vote/relay` (envía el voto patrocinado por el Fee Payer) y `/health` (verifica Neon + RPC Devnet + saldo de 10 SOL).
  - **Punto clave de seguridad (cintillo inferior):** el endpoint `/api/vote/relay` **nunca** acepta transacciones pre-armadas ni bytes opacos del cliente; siempre construye exclusivamente en el servidor la instrucción Anchor `cast_vote` (discriminador `global:cast_vote` + Borsh) hacia nuestro `PROGRAM_ID`, además de pre-validar la PDA `VoteReceipt` (`409 AlreadyVoted`). Todo cubierto con **15/15 tests Vitest**.
- **Transición:** *"Todo este trabajo técnico se traduce en una experiencia completamente transparente para el ciudadano en `/vote`."*

### Slide 9 — Portal del Votante (`/vote`): 0 SOL y Recibo QR (8:20–9:30)
- **En pantalla:** 3 columnas numeradas (`01 Identificación`, `02 Boleta Electoral`, `03 Recibo con Código QR`).
- **Qué decir:**
  - Resaltar que en `/vote` **no existe botón de wallet ni mención a criptomonedas**:
    - **01 Identificación:** lee la elección activa desde Devnet y valida cédula + OTP en `/api/auth/verify`.
    - **02 Boleta Electoral:** lee los candidatos directamente de las PDAs `Candidate` en Devnet, exige confirmación explícita y envía el voto patrocinado al Relayer.
    - **03 Recibo Verificable:** entrega un **código QR** auditable directamente en **Solana Explorer (`?cluster=devnet`)**, el `Tx Hash` copiable y acceso inmediato a `/results`.
- **Transición:** *"Por último, veamos cómo desplegamos e integramos todo a costo cero."*

### Slide 10 — Despliegue en Nube (\$0) y CI/CD (9:30–10:30)
- **En pantalla:** 3 tarjetas superiores (`Neon PostgreSQL`, `Render Blueprint`, `Vercel CI/CD`) y tabla de los 3 jobs en verde de `.github/workflows/ci.yml`.
- **Qué decir:**
  - Señalar los 3 servicios gratuitos conectados: **Neon** (BD SSL), **Render** (`render.yaml` + `Dockerfile` multi-stage `node:22-alpine` + `CORS_ORIGIN` restringido a Vercel) y **Vercel** (despliegue automático desde `main`).
  - Resaltar el pipeline **GitHub Actions CI** en verde en `main`: en cada PR/push se ejecutan automáticamente 3 jobs en paralelo (`shared-and-api` con 15/15 tests + `docker build`, `web` con `next build` y `smart-contract` con 8/8 `cargo test`).
- **Transición a Demo en Vivo (Slide 11):** *"Ahora pasemos a la demostración en vivo sobre `blockchain-sistema-electoral.vercel.app` y Solana Devnet."*

---

## 4. Guion de Demostración en Vivo (Slide 11 · ~6 minutos)

### Preparación 5 minutos antes de exponer
1. Abrir `https://electoral-api-19jp.onrender.com/health` para despertar el contenedor de Render y confirmar `{"status":"ok","dbOk":true,"rpcOk":true,"feePayerBalanceSol":10}`.
2. Tener abiertas 3 pestañas del navegador:
   - Pestaña 1: `https://blockchain-sistema-electoral.vercel.app/admin` (con Phantom/Solflare en **Devnet**).
   - Pestaña 2: `https://blockchain-sistema-electoral.vercel.app/vote`.
   - Pestaña 3: `https://blockchain-sistema-electoral.vercel.app/results`.

### Secuencia en Vivo
1. **CU1 — Gobernanza Multifirma (Daniel en `/admin`, ~2.5 min):**
   - Conectar **Miembro 1 (Phantom)** → mostrar `MultisigConfig (2-de-3)`.
   - Crear propuesta de elección `#1` cargando el **Merkle Root** desde Render (`ffcb852e...252638`) con ventana horaria activa (ej. 15 minutos) y 2–3 candidatos → se crea PDA `Proposal (1/2)`.
   - *(Prueba negativa)* Cambiar a una wallet externa al Consejo e intentar aprobar → mostrar rechazo on-chain **`UnauthorizedSigner`**.
   - Conectar **Miembro 2** → aprobar (`2/2`) y ejecutar apertura → la elección pasa a **`Active`** y aparece en `/results` y **Solana Explorer**.
2. **CU2 — Voto sin Gas y Auditoría (Ronald en `/vote` y `/results`, ~3.5 min):**
   - *(Prueba negativa 1)* Ingresar cédula no habilitada **`0990000001`** + OTP `123456` → denegada inmediatamente (`VoterNotEligible`) sin tocar Solana.
   - *(Voto feliz sin wallet)* Ingresar cédula habilitada **`0912345678`** + OTP **`123456`** → mostrar nombre enmascarado (*Ana S\*\*\* M\*\*\* V\*\*\**), elegir candidato, confirmar y emitir voto → aparece el **Recibo Verificable con código QR** y `Tx Hash`.
   - Hacer clic en **"Verificar en Solana Explorer"** para mostrar en vivo la transacción pagada por el Fee Payer (`6A8TG4n7...GQ9Zo`) y la PDA `VoteReceipt` creada.
   - *(Prueba negativa 2 — Doble voto)* Hacer clic en **"Registrar otro votante"** e intentar votar de nuevo con **`0912345678`** → bloqueado con **`AlreadyVoted`**.
   - Abrir `/results` → mostrar el conteo actualizado en vivo.
   - *(Cierre)* En `/admin`, aprobar con 2 firmas `finalize_election` → la elección pasa a **`Finalized`** y los resultados quedan sellados.

---

## 5. Cierre — Slide 12 (~1.5 minutos · Ronald / Ambos)

- **Qué decir:**
  - Resumir los 4 indicadores clave: **\$0** en infraestructura nube + Devnet, **0 SOL** requeridos por el ciudadano, **23+ tests automatizados** con CI en verde y quórum **2-de-3** on-chain.
  - Mencionar la hoja de ruta a **Mainnet-Beta**: hardware wallets Ledger en Squads v4, auditoría externa del contrato, integración con Registro Civil / biometría y secreto reforzado (*Commit-Reveal* o cifrado por umbral).
  - Agradecer al jurado e invitar a preguntas.

---

## 6. Banco Rápido de Preguntas del Jurado

1. **¿Cómo garantizan que el servidor en Render no fabrique votos falsos si él tiene la llave del Fee Payer?**  
   - El Fee Payer solo paga el gas. Para que Solana acepte `cast_vote`, el Smart Contract exige un `Merkle Proof` válido contra el `merkle_root` que **solo el Consejo Multifirma 2-de-3** pudo aprobar on-chain, y cada `voter_hash` solo puede crear una única PDA `VoteReceipt`.
2. **¿Cómo protegen al Fee Payer de que un atacante envíe transacciones arbitrarias para drenar sus SOL?**  
   - `POST /api/vote/relay` nunca recibe transacciones armadas ni bytes opacos del cliente; tras validar un JWT firmado de 15 minutos, el servidor construye exclusivamente la instrucción `cast_vote` hacia nuestro `PROGRAM_ID` oficial.
3. **¿Por qué usaron un proxy `/api/rpc` en Next.js y `fetchMultiple` en `/results`?**  
   - Para evitar exponer claves RPC al navegador, filtrar métodos JSON-RPC permitidos y evitar los errores `429 Too Many Requests` del RPC público de Devnet que ocurren con `getProgramAccounts`.
4. **¿Qué pasa si Render se duerme en el plan gratuito durante una elección?**  
   - En la demo académica solo tarda ~15 segundos en despertar en el primer request y lo verificamos con `/health` antes de iniciar. En producción real se despliega en instancias dedicadas siempre activas con balanceo de carga y nodos RPC dedicados.
