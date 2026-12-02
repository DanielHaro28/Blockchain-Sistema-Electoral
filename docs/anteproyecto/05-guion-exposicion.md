# Guion y Distribución de Exposición (20 minutos) — Grupo 2

**Fecha de presentación:** 3 de diciembre  
**Duración total:** ~20 minutos (**10 minutos por integrante**)  
**Tema:** Sistema de Votación Electoral sobre Solana con Multifirmas  

---

## 1. Mapa de Evaluación (20 puntos totales)

| Criterio de evaluación | Puntos | Diapositivas | Responsable |
|---|---:|---|---|
| Explicación de cada una de las tecnologías a utilizar | **5 pts** | Slides 4, 5 y 8 | Integrante 1 (On-Chain) + Integrante 2 (Off-Chain/Web) |
| Explicación del despliegue de todos los componentes | **5 pts** | Slides 11, 12 y 13 | Integrante 2 |
| Diagrama de bloque funcional de la solución preliminar | **3 pts** | Slide 3 | Integrante 1 |
| Diagrama de flujo de proceso para cada caso de uso (2) | **6 pts** | Slide 6 (CU1) y Slide 9–10 (CU2) | Integrante 1 (CU1) + Integrante 2 (CU2) |
| Referencias finales a trabajos relacionados | **1 pt** | Slide 14 | Integrante 2 |
| **TOTAL** | **20 pts** | **14 slides** | **10 min + 10 min** |

---

## 2. Guion — Integrante 1 (Minutos 0:00 a 10:00)

### Slide 1 — Portada y Problema (1.5 min)
- Presentar al Grupo 2 y el título del proyecto.
- Plantear el problema en dos frases:
  1. En sistemas tradicionales (o smart contracts con un solo administrador), **una sola autoridad puede alterar el padrón, abrir/cerrar urnas o manipular resultados** (punto único de fallo).
  2. En blockchains tradicionales, el costo por transacción y exigir billeteras cripto a cada ciudadano hacen inviable una elección real.
- Presentar la propuesta: **Solana + Multifirmas $M$-de-$N$ + Voto sin gas para el ciudadano**.

### Slide 2 — Roles del Sistema: ¿Quién usa Wallet y quién NO? (1 min)
- Dejar claro desde el inicio (evita confusiones del jurado):
  - **Consejo Electoral ($N$ firmantes):** Sí usan wallets nativas de Solana (**Phantom / Solflare**) para gobernanza multifirma.
  - **Votantes:** **No** tienen cuenta de Solana ni criptomonedas; se autentican con su identificación personal.
  - **Observadores:** Auditan resultados en vivo en la dApp y en Solana Explorer.

### Slide 3 — Diagrama de Bloque Funcional (2 min — *3 puntos*)
- Mostrar el diagrama de `01-arquitectura-y-diagramas.md` (Sección 2).
- Recorrer las 4 capas de arriba hacia abajo:
  1. Usuarios/Actores
  2. Frontend (dApp Web en Next.js)
  3. Capa Off-Chain (Servicio de Identidad + PostgreSQL + Árbol de Merkle + Fee Payer)
  4. Capa On-Chain (Solana Devnet + Programa Anchor + 5 cuentas PDA: `MultisigConfig`, `Proposal`, `Election`, `Candidate`, `VoteReceipt`).

### Slides 4 y 5 — Tecnologías On-Chain y Multifirmas (2.5 min — *parte de 5 puntos*)
- Explicar **Solana** (PoH, velocidad sub-segundo, comisiones mínimas, modelo PDA y separación nativa de `Fee Payer`).
- Explicar **Rust + Anchor Framework** (seguridad de memoria, validación de cuentas/firmantes e IDL).
- Explicar **Multifirma $M$-de-$N$** (módulo propio en Anchor inspirado en **Squads Protocol v4**, para evitar manipulación unilateral).
- Explicar **Phantom / Solflare + `@solana/wallet-adapter`** (y por qué son nativas de Solana frente a MetaMask).

### Slide 6 — Diagrama de Flujo: Caso de Uso 1 (3 min — *3 de 6 puntos*)
- Presentar el diagrama de `01-arquitectura-y-diagramas.md` (Sección 3): **"Creación, Aprobación Multifirma ($M$-de-$N$) y Apertura de Elección"**.
- Explicar paso a paso con énfasis en las decisiones:
  1. Un miembro del consejo propone elección + candidatos + `Merkle Root` del padrón (`create_proposal`).
  2. Validación on-chain de pertenencia a `MultisigConfig`.
  3. Recolección de firmas (`approve_proposal`) con control de duplicados y expiración.
  4. Al alcanzar el umbral $M$, se ejecutan atómicamente las cuentas `Election` y `Candidate` y la elección pasa a `Active`.
- **Transición a Integrante 2:** *"Una vez que el Consejo Multifirma abre la elección de forma inmutable en Solana, mi compañero explicará las tecnologías off-chain, cómo vota un ciudadano sin necesidad de billetera y cómo desplegaremos todos los componentes."*

---

## 3. Guion — Integrante 2 (Minutos 10:00 a 20:00)

### Slide 7 y 8 — Tecnologías Frontend, Off-Chain y Criptografía Auxiliar (2 min — *parte de 5 puntos*)
- **Frontend:** Next.js + React + TypeScript + Tailwind CSS (los 3 módulos visuales).
- **Backend y BD:** Node.js + PostgreSQL (mantiene los datos personales/cédulas fuera de la blockchain).
- **Árbol de Merkle (`SHA-256`):** Permite resumir todo el padrón en 32 bytes (`Merkle Root`) ahorrando *rent* en Solana y verificando elegibilidad on-chain.
- **Servicio Fee Payer (Relayer):** Financiado por la tesorería electoral; cubre el costo del voto para que el ciudadano vote con 0 SOL.
- **Herramientas de pruebas:** `solana-test-validator` (Localnet), Docker y Solana Explorer.

### Slides 9 y 10 — Diagrama de Flujo: Caso de Uso 2 (3.5 min — *3 de 6 puntos*)
- Presentar el diagrama de `01-arquitectura-y-diagramas.md` (Sección 4): **"Emisión de Voto Verificado sin Gas y Cierre/Escrutinio Multifirma"**.
- Recorrer el flujo explicando los 3 filtros atómicos dentro del Smart Contract de Solana:
  1. Ciudadano ingresa su identificación → backend valida padrón y entrega `voter_hash` + `Merkle Proof`.
  2. Votante elige candidato → el servicio **Fee Payer** co-firma solo para pagar el gas y envía a Solana.
  3. En Solana ocurren 3 validaciones obligatorias:
     - Elección `Active` y dentro del horario (`Clock` sysvar).
     - `Merkle Proof` válido contra el `Merkle Root` aprobado por la multifirma.
     - No existe la PDA `VoteReceipt(election_id, voter_hash)` → **bloquea el doble voto**.
  4. Creación de `VoteReceipt`, incremento atómico del candidato, entrega de recibo QR/Tx Hash, y cierre final mediante `finalize_election` por el Consejo Multifirma.

### Slides 11, 12 y 13 — Estrategia y Despliegue de Todos los Componentes (3.5 min — *5 puntos*)
- Mostrar el diagrama de despliegue de `03-despliegue.md`.
- Explicar los entornos:
  - **Localnet** (desarrollo y pruebas) → **Solana Devnet** (entrega/demo gratuita con SOL de faucet; aclarar por qué **Devnet** y no Testnet) → proyección a **Mainnet-Beta**.
- Explicar cómo se despliega cada componente (costo \$0):
  - **Smart Contract:** `anchor build` → `anchor deploy --provider.cluster devnet` → obtención del `Program ID` → **transferencia de `Upgrade Authority` a la cuenta Multifirma**.
  - **Consejo Multifirma y Fee Payer:** inicialización con $N$ wallets Phantom/Solflare en Devnet y fondeo con faucet.
  - **PostgreSQL:** Supabase / Neon con SSL.
  - **Backend (Identidad/Merkle/Fee Payer):** Contenedor Docker en Render / Railway con variables de entorno seguras.
  - **Frontend:** CI/CD desde GitHub en Vercel / Cloudflare Pages (HTTPS).
  - **Auditoría:** Solana Explorer en Devnet.

### Slide 14 — Trabajos Relacionados y Cierre (1 min — *1 punto*)
- Mostrar las referencias clave de `04-referencias.md` (literatura académica de e-voting + Solana Whitepaper + Squads v4 + SPL Governance + Anchor).
- Cerrar agradeciendo y abriendo espacio a preguntas.

---

## 4. Banco de Preguntas Frecuentes del Jurado (y cómo responderlas)

1. **¿Cómo vota un ciudadano común si no tiene wallet ni criptomonedas?**
   - *Respuesta:* Solo los miembros del Consejo Electoral (3–5 personas) usan wallets (Phantom/Solflare). El ciudadano se autentica con su identificación en el sistema, y gracias a la separación nativa de **Fee Payer** en Solana, una cuenta patrocinada paga los micro-centavos de gas de forma transparente.

2. **Si el votante entra con su cédula a un servidor web, ¿por qué usar Solana y no una base de datos normal?**
   - *Respuesta:* En una base de datos tradicional un administrador puede insertar votantes falsos o alterar resultados sin dejar rastro. Con Solana + Multifirma + Merkle Root: (a) nadie cambia reglas ni el padrón sin $M$-de-$N$ firmas, (b) el servidor no puede inventar votos porque fallaría la verificación del `Merkle Proof` on-chain, (c) la PDA `VoteReceipt` bloquea el doble voto en la blockchain, y (d) el conteo es público e inmutable.

3. **¿La cédula del votante queda visible en la blockchain?**
   - *Respuesta:* No. Los datos personales permanecen en PostgreSQL off-chain. En Solana solo se procesa `voter_hash = SHA256(documento + salt_elección)`, que no revela la identidad real del ciudadano.

4. **¿Qué pasa con el secreto del voto (que nadie vea por quién votó alguien o resultados parciales)?**
   - *Respuesta:* Como base preliminar, separamos la identidad real mediante `voter_hash` y manejamos la auditoría transparente en tiempo real. Como extensión de privacidad en fases avanzadas, la arquitectura permite incorporar un esquema *Commit-Reveal* o cifrado por umbral (*Shamir Secret Sharing*) usando las mismas claves del Consejo Multifirma para descifrar votos solo tras el cierre de urnas.

5. **¿Qué pasa si un miembro del Consejo Electoral pierde su llave privada o renuncia?**
   - *Respuesta:* Justamente para eso existe el umbral $M$-de-$N$ (por ejemplo, 2 de 3 o 3 de 5): la elección no se bloquea por la pérdida de 1 firmante, y los miembros restantes con quórum $M$ pueden aprobar una propuesta on-chain para rotar o reemplazar la llave comprometida.

6. **¿Cuánto cuesta desplegar y probar el sistema?**
   - *Respuesta:* \$0 en todo el proyecto académico: usamos **Localnet** para desarrollo y **Solana Devnet** (con SOL gratuitos del faucet oficial) junto con capas gratuitas de Vercel, Render/Railway y Supabase/Neon. En un escenario real en Mainnet-Beta, el costo por voto en Solana sería de fracciones de centavo de dólar.
