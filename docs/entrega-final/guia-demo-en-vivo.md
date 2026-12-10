# Guía Paso a Paso de la Demostración en Vivo — Grupo 2

**Aplicación en producción (Vercel):** `https://blockchain-sistema-electoral.vercel.app`  
**Backend API & Relayer (Render):** `https://electoral-api-19jp.onrender.com`  
**Program ID (Solana Devnet):** `5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ`  
**MultisigConfig PDA (2-de-3):** `53mWX76hd6eJSJzT6yRpiKpbBDGSNLBjUs38wLBeqJaW`  
**Fee Payer (Devnet):** `6A8TG4n7RNChmTaD3Qrma4zteuYmZ4yTTh5BJZmGQ9Zo`  
**Merkle Root Padrón Elección `#1`:** `ffcb852e2ed52cb5d5531134099ae76a46cb9ba686216cdb51fcf274d9252638`

---

## Paso 0 — Preparación (5 minutos antes de exponer)

1. **Despertar Render (plan gratuito):** abrir en el navegador:
   ```text
   https://electoral-api-19jp.onrender.com/health
   ```
   Esperar ~15 segundos hasta confirmar:
   ```json
   {"status":"ok","dbOk":true,"rpcOk":true,"feePayerBalanceSol":10}
   ```
2. **Abrir 3 pestañas listas en el navegador:**
   - Pestaña 1 (`/admin`): `https://blockchain-sistema-electoral.vercel.app/admin` (con **Phantom** o **Solflare** configurada en **Solana Devnet** y con SOL de prueba para firmar).
   - Pestaña 2 (`/vote`): `https://blockchain-sistema-electoral.vercel.app/vote` *(sin wallet conectada)*.
   - Pestaña 3 (`/results`): `https://blockchain-sistema-electoral.vercel.app/results`.
3. **Wallets del Consejo Multifirma (`2-de-3`):**
   - Miembro 1 (Daniel): `P1yymghm9kFQLSsVP6NdsMCkSxhxKL7WCJNNWaJdzk1`
   - Miembro 2 (Daniel subcuenta): `5cp2qhG3UpwPBff28HpdR56BLt8WzFbCWSAt2ZAYH6kw`
   - Miembro 3 (Ronald): `6jjn22MfZ3rJfQy6GPdue4XSN4KjxEuXkBzEVcqGGU4N`

---

## Paso 1 — Caso de Uso 1: Gobernanza Multifirma 2-de-3 (`/admin`)

1. **Conectar Miembro 1:**
   - Conectar Phantom/Solflare en `/admin` y mostrar la tarjeta `MultisigConfig` con los 3 firmantes autorizados y el umbral **`2-de-3`**.
2. **Crear Propuesta de Elección (`1/2`):**
   - Ingresar `Election ID: 1`, título (ej. *Elección Consejo Electoral Universitario 2026*), ventana horaria activa (desde ahora hasta `+30 min`) y 2–3 candidatos.
   - Presionar el botón para obtener el **Merkle Root** desde el backend en Render (debe cargar `ffcb852e2ed52cb5d5531134099ae76a46cb9ba686216cdb51fcf274d9252638`).
   - Firmar `create_proposal` → aparece la PDA `Proposal` en estado **`Pending (1/2)`**.
3. **Prueba Negativa (Firmante No Autorizado):**
   - Cambiar en Phantom/Solflare a una wallet ajena al Consejo e intentar presionar **Aprobar**.
   - Mostrar cómo el contrato rechaza la transacción on-chain con **`UnauthorizedSigner`**.
4. **Aprobación del Segundo Miembro y Apertura (`2/2`):**
   - Conectar **Miembro 2** (o Miembro 3), presionar **Aprobar** (`2/2`) y **Ejecutar**.
   - La Elección `#1` pasa a estado **`Active`** y aparece de inmediato en `/vote`, `/results` y **Solana Explorer**.

---

## Paso 2 — Caso de Uso 2: Voto sin Wallet (0 SOL) y Recibo QR (`/vote`)

> **Importante:** en `/vote` **no se conecta ninguna wallet**. El ciudadano solo usa su cédula y OTP.

1. **Prueba Negativa 1 — Ciudadano NO Habilitado:**
   - Ingresar cédula **`0990000001`** y OTP **`123456`**.
   - Mostrar que el backend rechaza el acceso (`VoterNotEligible`) sin tocar la blockchain.
2. **Voto Real sin Gas (0 SOL):**
   - Ingresar cédula **`0912345678`** y OTP **`123456`** *(para ensayos previos usar `0950000001` y dejar `0912345678` libre para el jurado)*.
   - Mostrar el nombre enmascarado (*Ana S\*\*\* M\*\*\* V\*\*\**) y la boleta cargada directamente desde Solana Devnet.
   - Seleccionar un candidato → **Confirmar y Emitir Voto**.
   - Mostrar el **Recibo Verificable** con el **código QR** y el `Tx Hash`.
   - Hacer clic en **Verificar en Solana Explorer** para mostrar en vivo:
     - Que el gas fue pagado por el **Fee Payer** (`6A8TG4n7...GQ9Zo`),
     - Que el ciudadano no usó wallet ni gastó SOL,
     - Que se creó la cuenta PDA única `VoteReceipt`.
3. **Prueba Negativa 2 — Intento de Doble Voto:**
   - Presionar **Registrar otro votante** e intentar votar nuevamente con **`0912345678`** + **`123456`**.
   - Mostrar el bloqueo inmediato **`AlreadyVoted`**.
4. **Participación Interactiva de los Oyentes (opcional):**
   - Compartir el documento [padron-votantes-demo.md](./padron-votantes-demo.md) (cédulas `0950000001` a `0950000021`, OTP `123456`) para que el público vote desde sus teléfonos en `https://blockchain-sistema-electoral.vercel.app/vote` mientras se ve subir el conteo en vivo en `/results`.

---

## Paso 3 — Transparencia (`/results`) y Cierre Oficial (`/admin`)

1. Abrir `/results` → mostrar las barras y conteos actualizándose en tiempo real desde las PDAs `Candidate` de Solana Devnet y los enlaces a Solana Explorer.
2. Volver a `/admin` → crear y aprobar con **2 firmas** la propuesta **`FinalizeElection`** para la Elección `#1`.
3. Confirmar que el estado cambia a **`Finalized`** en `/results` y que cualquier intento posterior de votar en `/vote` queda bloqueado (`ElectionNotActive`).

---

## Nota para Ensayos Previos a la Sustentación

- Cada cédula solo puede emitir **1 voto por `election_id`** (garantía criptográfica de `VoteReceipt`).
- En tus ensayos previos, **no ejecutes `FinalizeElection`** sobre la Elección `#1` si quieres reutilizarla el día de la presentación, y usa únicamente las cédulas `0950000019`, `0950000020` o `0950000021` para dejar libres las principales (`0912345678`–`0945678901`) y las de los oyentes (`0950000001`–`0950000018`).
