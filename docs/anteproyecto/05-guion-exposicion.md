# Guion y Distribución de Exposición (20 minutos) — Grupo 2

**Fecha de presentación:** 3 de diciembre  
**Duración total:** 20 minutos (**10 minutos por integrante**)  
**Expositores:** **Daniel Haro** (Parte 1 · Slides 1–6 · 0:00–10:00) y **Ronald Gómez** (Parte 2 · Slides 7–14 · 10:00–20:00)  
**Tema:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma

---

## 1. Mapa de Evaluación (20 puntos totales)

| Criterio de evaluación | Puntos | Diapositivas | Responsable |
|---|---:|---|---|
| Explicación de cada una de las tecnologías a utilizar | **5 pts** | Slides 4, 5, 7 y 8 | **Daniel Haro** (On-Chain) + **Ronald Gómez** (Off-Chain/Web) |
| Explicación del despliegue de todos los componentes | **5 pts** | Slides 11, 12 y 13 | **Ronald Gómez** |
| Diagrama de bloque funcional de la solución preliminar | **3 pts** | Slide 3 | **Daniel Haro** |
| Diagrama de flujo de proceso para cada caso de uso (2) | **6 pts** | Slide 6 (CU1) y Slides 9–10 (CU2) | **Daniel Haro** (CU1) + **Ronald Gómez** (CU2) |
| Referencias finales a trabajos relacionados | **1 pt** | Slide 14 | **Ronald Gómez** |
| **TOTAL** | **20 pts** | **14 slides** | **10 min + 10 min** |

---

## 2. Guion — Daniel Haro (Minutos 0:00 a 10:00 · Slides 1 a 6)

### Slide 1 — Portada, El Problema y Nuestra Propuesta (0:00–1:30 · 1.5 min)
- **En pantalla:** Título principal, línea de expositores (*Daniel Haro · Ronald Gómez*), tarjeta blanca *El Problema* (izquierda) y panel oscuro *Nuestra Propuesta* (derecha).
- **Qué decir:**
  - Saludar al jurado, presentar al **Grupo 2** (**Daniel Haro** y **Ronald Gómez**) y leer el título del proyecto.
  - Señalar la tarjeta izquierda (**El Problema**):
    1. **Punto único de fallo:** en sistemas tradicionales o smart contracts con un solo administrador, una única autoridad puede alterar el padrón, abrir o cerrar urnas o manipular resultados.
    2. **Barrera cripto y costos:** en blockchains tradicionales, exigir billeteras y pago de gas a cada ciudadano hace inviable una elección real.
  - Señalar el panel derecho (**Nuestra Propuesta**): resolvemos esto combinando **Solana** (confirmaciones sub-segundo, comisiones mínimas y PDAs anti-doble voto), **Multifirmas $M$-de-$N$** (ninguna regla crítica se aprueba con una sola firma) y **voto sin gas (0 SOL)** usando solo la identificación personal.
- **Transición:** *"Para entender cómo logramos que el ciudadano vote sin criptomonedas pero el sistema siga siendo descentralizado, veamos los roles."*

### Slide 2 — ¿Quién usa Wallet y quién NO? (1:30–2:30 · 1.0 min)
- **En pantalla:** Las 3 columnas numeradas (`01 Consejo Electoral`, `02 Ciudadano Votante`, `03 Observadores`).
- **Qué decir:**
  - Aclarar desde el principio quién interactúa con cripto y quién no (esto evita confusiones del jurado):
    - **01 Consejo Electoral ($N$ firmantes, ej. 2-de-3 o 3-de-5):** son los **únicos** que usan wallets nativas de Solana (**Phantom / Solflare**) para crear elecciones, fijar candidatos, aprobar el `Merkle Root` y cerrar oficialmente el escrutinio.
    - **02 Ciudadano Votante (Sin Wallet · 0 SOL):** **no** tiene cuenta de Solana ni criptomonedas; se autentica con su **identificación personal** (cédula / DNI) y el servicio **Fee Payer** cubre el gas en segundo plano.
    - **03 Observadores (Solo Lectura):** auditan el conteo en vivo desde el Tablero de Transparencia y verifican transacciones y recibos QR en **Solana Explorer** sin registro previo.
- **Transición:** *"Ahora veamos cómo se conectan estos tres actores dentro de nuestra arquitectura."*

### Slide 3 — Diagrama de Bloque Funcional (4 Capas) (2:30–4:30 · 2.0 min — *3 puntos*)
- **En pantalla:** Diagrama de arquitectura de 4 bandas horizontales, recorriéndolo de arriba hacia abajo.
- **Qué decir:**
  - **Capa 1 — Actores y Usuarios:** los tres roles recién presentados (Consejo Electoral, Ciudadano Votante y Observadores/Ciudadanía).
  - **Capa 2 — dApp Web (Next.js + TS):** tres módulos separados por rol: *Panel Gobernanza Multifirma* (propuestas y firmas), *Portal de Votación* (acceso, boleta y recibo QR) y *Tablero de Transparencia* (resultados en tiempo real).
  - **Capa 3 — Off-Chain (Node.js / Docker):**
    - *Identidad + PostgreSQL:* guarda el padrón privado fuera de la blockchain y deriva `voter_hash`.
    - *Motor Árbol de Merkle:* genera el `Merkle Root` (32 bytes) y las pruebas de inclusión (`Merkle Proofs`).
    - *Fee Payer (Relayer):* paga el gas en SOL para que el ciudadano vote con 0 SOL.
  - **Capa 4 — On-Chain (Solana Devnet):** ingresa por el *Nodo RPC* (Helius / Oficial) hacia el **Programa Electoral (Rust / Anchor)**, que gestiona la multifirma $M$-de-$N$, la validación del voto (Merkle, `Clock` y PDA única) y persiste **5 cuentas de estado (PDAs)**: `MultisigConfig`, `Proposal`, `Election`, `Candidate` y `VoteReceipt`, todo auditable públicamente en **Solana Explorer**.
- **Transición:** *"Veamos ahora las tecnologías que sostienen la capa On-Chain que acabamos de ver abajo."*

### Slide 4 — Tecnologías On-Chain: Solana, Rust y Anchor Framework (4:30–5:45 · 1.25 min — *parte de 5 puntos*)
- **En pantalla:** Las 3 tarjetas (`Solana (L1)`, `Rust`, `Anchor Framework`).
- **Qué decir:**
  - **Solana (L1):** combina *Proof of History (PoH)* y *Tower BFT* para lograr confirmaciones sub-segundo y soportar miles de votos concurrentes. Su comisión mínima (~0.000005 SOL) hace viable el patrocinio total, y sus **PDAs** junto con la separación nativa de **Fee Payer** garantizan *1 persona = 1 voto* sin gas para el votante.
  - **Rust:** lenguaje compilado a bytecode **SBF**; ofrece seguridad de memoria sin recolector de basura y tipado estricto que previene desbordamientos aritméticos en el conteo, con el menor consumo de cómputo en Solana.
  - **Anchor Framework:** framework estándar de smart contracts en Solana; valida declarativamente firmantes, cuentas y semillas de PDAs (evitando ataques por sustitución de cuentas) y genera el **IDL** tipado que comparten Frontend y Backend.
- **Transición:** *"Sobre Solana y Anchor construimos la capa de gobernanza y la conexión de billeteras del consejo."*

### Slide 5 — Multifirma M-de-N y Billeteras Nativas (5:45–7:00 · 1.25 min — *parte de 5 puntos*)
- **En pantalla:** Panel oscuro a la izquierda (*Multifirma M-de-N en Anchor*) y dos tarjetas a la derecha (*Phantom y Solflare* y *SDK Web3 en TypeScript*).
- **Qué decir:**
  - **Multifirma $M$-de-$N$ en Anchor (referencia: Squads Protocol v4):** módulo propio donde toda decisión crítica requiere quórum de al menos $M$ de $N$ miembros del Consejo: crear elecciones, fijar candidatos, publicar el `Merkle Root`, abrir/pausar por emergencia o finalizar el escrutinio, e incluso controlar la `Upgrade Authority` del contrato y la tesorería del `Fee Payer`.
  - **Phantom y Solflare (Solo Consejo):** billeteras nativas de Solana con soporte directo para **Devnet** y múltiples firmantes. Aclarar al jurado: **no usamos MetaMask** porque MetaMask pertenece a redes EVM (Ethereum) y no al ecosistema Solana.
  - **SDK Web3 en TypeScript:** `@solana/wallet-adapter` conecta Phantom/Solflare en el Panel del Consejo, mientras que `@coral-xyz/anchor` y `@solana/web3.js` ejecutan las instrucciones del IDL y co-firman las transacciones en el Relayer.
- **Transición:** *"Con la tecnología On-Chain clara, pasemos al primer caso de uso: cómo nace y se abre una elección."*

### Slide 6 — Caso de Uso 1: Creación, Aprobación Multifirma (M-de-N) y Apertura (7:00–10:00 · 3.0 min — *3 de 6 puntos*)
- **En pantalla:** Diagrama de flujo completo del Caso de Uso 1 (pasos 1 al 6, 3 rombos de decisión y nodo final `FIN: ELECCIÓN ACTIVA`).
- **Qué decir:**
  - Recorrer el flujo siguiendo las flechas de arriba hacia abajo:
    1. **Paso 1 — Conecta Wallet:** un miembro del Consejo conecta su Phantom/Solflare y carga fechas, lista de candidatos y el `Merkle Root` del padrón.
    2. **Paso 2 — `create_proposal`:** envía la transacción a Solana Devnet.
    3. **Rombo 1 (`¿Wallet en MultisigConfig?`):** el contrato verifica on-chain que la wallet pertenezca al consejo; si **No**, rechaza con `UnauthorizedSigner`. Si **Sí**, pasa al **Paso 3**: crea la PDA `Proposal` en estado `Pending` con `Firmas: 1 / M`.
    4. **Paso 4 — Otro miembro firma (`approve_proposal`):** los demás consejeros firman la propuesta.
    5. **Rombo 2 (`¿Válido, único y vigente?`):** valida que la firma pertenezca al consejo, no esté duplicada y no haya expirado; si **No**, revierte (`Expired / Duplicado`). Si **Sí**, pasa al **Paso 5** y suma la aprobación.
    6. **Rombo 3 (`¿Aprobaciones >= Umbral M?`):** si **No** (faltan firmas), el flujo regresa al Paso 4 en espera de otro miembro. Cuando **Sí** alcanza el umbral $M$, pasa al **Paso 6**: ejecuta atómicamente `create_and_open_election`, creando las PDAs `Election` (con su `Merkle Root`) y `Candidate[]`.
    7. **FIN: ELECCIÓN ACTIVA:** queda visible en el Portal de Votación y verificable en Solana Explorer.
- **Transición a Ronald Gómez:** *"Una vez que el Consejo Multifirma abre la elección de forma inmutable en Solana, mi compañero Ronald explicará las tecnologías off-chain, cómo vota un ciudadano sin billetera y cómo desplegaremos todos los componentes."*

---

## 3. Guion — Ronald Gómez (Minutos 10:00 a 20:00 · Slides 7 a 14)

### Slide 7 — Tecnologías Web y Off-Chain: Frontend, Backend y Base de Datos (10:00–11:00 · 1.0 min — *parte de 5 puntos*)
- **En pantalla:** Las 3 tarjetas (`Next.js + TypeScript`, `Node.js + TypeScript`, `PostgreSQL`).
- **Qué decir:**
  - **Next.js + TypeScript + Tailwind CSS:** construye la dApp Web con tres vistas claras: el *Panel del Consejo* (propuestas multifirma), el *Portal del Votante* (ingreso con cédula, boleta y recibo QR) y el *Tablero Público* (escrutinio en vivo con enlaces a Solana Explorer).
  - **Node.js + TypeScript (Express / Fastify):** nuestra API REST Electoral autentica al ciudadano, deriva el `voter_hash` determinístico, genera las pruebas individuales (`Merkle Proofs`) y opera el servicio **Fee Payer** compartiendo tipos e IDL con el frontend.
  - **PostgreSQL:** resguarda el padrón y la auditoría off-chain; mantiene cédulas y datos personales **fuera de Solana** para proteger la privacidad frente al libro mayor público, mediante conexión cifrada por SSL/TLS.
- **Transición:** *"Veamos qué piezas criptográficas y de pruebas conectan este backend con Solana."*

### Slide 8 — Árboles de Merkle, Fee Payer y Stack Completo (11:00–12:00 · 1.0 min — *parte de 5 puntos*)
- **En pantalla:** Las 3 tarjetas superiores y la tabla resumen del stack completo abajo.
- **Qué decir:**
  - Explicar las **3 tarjetas superiores** (40 s):
    1. **Árbol de Merkle (`SHA-256`):** resume todo el padrón electoral en solo **32 bytes** (`Merkle Root`), ahorrando costos de almacenamiento (*rent*) en Solana y permitiendo verificar elegibilidad on-chain sin subir la lista de ciudadanos.
    2. **Fee Payer (Relayer):** la tesorería electoral cubre el gas de Solana para que el ciudadano vote con **0 SOL**.
    3. **Pruebas y DevOps:** usamos `solana-test-validator` (Localnet), Docker Compose, **GitHub Actions** y Solana Explorer.
  - **Cierre visual con la tabla inferior** (15–20 s, **no leer fila por fila**): señalar que la tabla resume nuestras 6 capas tecnológicas (*Blockchain/SC, Multifirmas, Wallets/Web3, Frontend, Off-Chain y DevOps/QA*) integradas de punta a punta.
- **Transición:** *"Ahora veamos el Caso de Uso 2, dividido en dos láminas: primero lo que pasa off-chain con el votante, y luego lo que valida Solana."*

### Slide 9 — Caso de Uso 2 (Parte 1 de 2 — Capa Off-Chain): Emisión de Voto sin Gas (12:00–13:30 · 1.5 min — *parte de 3 de 6 puntos*)
- **En pantalla:** Diagrama de flujo Off-Chain (pasos 1 al 5) y la barra inferior de privacidad y control.
- **Qué decir:**
  - Recorrer los pasos en orden:
    1. **Paso 1 — Identificación:** el ciudadano ingresa su cédula/carnet + verificación (OTP o mesa).
    2. **Paso 2 — Valida Padrón:** el backend consulta de forma segura en PostgreSQL.
    3. **Rombo (`¿Ciudadano habilitado?`):** si **No**, termina en *Denegado (No habilitado)*. Si **Sí**, continúa al **Paso 3**: genera las credenciales criptográficas (`voter_hash` + `Merkle Proof`).
    4. **Paso 4 — Boleta y Selección:** el ciudadano elige su candidato y se construye la instrucción `cast_vote`.
    5. **Paso 5 — Fee Payer (Relayer):** el backend co-firma solo para pagar el gas en SOL (**0 SOL** para el votante) y envía la transacción a Solana.
  - Señalar la **barra inferior**: remarcar dos garantías clave: la cédula nunca viaja a la red (solo `voter_hash = SHA256(documento + salt)`), y el Relayer **no puede inventar votos** porque necesita un `Merkle Proof` válido contra la raíz firmada por el Consejo.
- **Transición:** *"Veamos ahora qué ocurre exactamente dentro de Solana cuando llega esa transacción `cast_vote`."*

### Slide 10 — Caso de Uso 2 (Parte 2 de 2 — Capa On-Chain): 3 Validaciones Atómicas, Recibo y Cierre (13:30–15:30 · 2.0 min — *parte de 3 de 6 puntos*)
- **En pantalla:** Diagrama On-Chain con los 3 filtros en fila superior y los pasos 6, 7, 8 y nodo final abajo.
- **Qué decir:**
  - Al llegar `Tx cast_vote` desde el Fee Payer, el Smart Contract ejecuta **3 filtros atómicos obligatorios**:
    - **Filtro 1 (`¿Active y en horario Clock?`):** verifica que la elección esté activa y dentro de la ventana temporal usando el sysvar `Clock`; si **No**, rechaza con `ElectionNotActive`.
    - **Filtro 2 (`¿Merkle Proof == Merkle Root?`):** valida criptográficamente el `Merkle Proof` contra la raíz aprobada por la multifirma; si **No**, rechaza con `InvalidMerkleProof`.
    - **Filtro 3 (`¿Ya existe PDA VoteReceipt?`):** comprueba si existe la PDA `VoteReceipt(election_id, voter_hash)`. Si **Sí**, bloquea el doble voto con `AlreadyVoted`. Si **No** (voto único), avanza.
  - Recorrer la fila inferior de cierre:
    - **Paso 6 — Registro Atómico:** crea la PDA `VoteReceipt` e incrementa `votes += 1` en el candidato.
    - **Paso 7 — Confirmación y Recibo:** devuelve el `Tx Hash` y un código **QR** auditable en Solana Explorer.
    - **Paso 8 — Cierre Multifirma:** al vencer el horario, el Consejo $M$-de-$N$ ejecuta `finalize_election`, llegando a **FIN: ESCRUTINIO PÚBLICO SELLADO**.
- **Transición:** *"Una vez entendido todo el flujo funcional, veamos cómo desplegamos cada componente sin costo."*

### Slide 11 — Estrategia y Diagrama de Despliegue (15:30–16:30 · 1.0 min — *parte de 5 puntos*)
- **En pantalla:** Las 3 tarjetas de entornos arriba (`Localnet`, `Solana Devnet`, `Mainnet-Beta`) y el diagrama de 3 columnas abajo.
- **Qué decir:**
  - Explicar los **3 entornos**:
    1. **Localnet (Desarrollo):** `solana-test-validator` + Docker Compose para correr pruebas rápidas `anchor test`.
    2. **Solana Devnet (Entrega \$0):** red oficial para dApps con SOL gratuitos de faucet. **Aclarar por qué Devnet y no Testnet:** Testnet está enfocada en pruebas de estrés de validadores y se reinicia con frecuencia, mientras que Devnet es estable para demos de dApps.
    3. **Mainnet-Beta (Proyección):** producción real con auditoría externa, billeteras hardware Ledger y RPC dedicado.
  - Señalar brevemente el flujo de izquierda a derecha en el **diagrama**: *Desarrollo Local (Localnet + Docker → GitHub CI/CD)* despliega por una parte a la *Nube Gratuita (\$0 con HTTPS/TLS)* —Frontend, Backend y PostgreSQL— y por otra el bytecode SBF a la *Red Pública Solana Devnet* (RPC, Programa Electoral con `Upgrade Authority = Multifirma M-de-N` y Solana Explorer).
- **Transición:** *"Concretamente, este despliegue gratuito se ejecuta en 6 pasos ordenados."*

### Slide 12 — Procedimiento Paso a Paso (6 Componentes · Costo \$0) (16:30–18:00 · 1.5 min — *parte de 5 puntos*)
- **En pantalla:** Cuadrícula de 6 tarjetas numeradas del `01` al `06`.
- **Qué decir (recorrer ágilmente, ~15 s por tarjeta):**
  - **01 Smart Contract (Devnet):** compilamos con `anchor build`, cargamos ~2–4 SOL desde el faucet, desplegamos con `anchor deploy` y **transferimos la `Upgrade Authority` a la cuenta Multifirma** para que nadie modifique el contrato unilateralmente.
  - **02 Consejo y Fee Payer:** conectamos las wallets Phantom/Solflare en Devnet, ejecutamos `initialize_multisig` ($N$ llaves, umbral $M$) y fondeamos la cuenta del Relayer.
  - **03 PostgreSQL (Off-Chain):** aprovisionamos la instancia en **Supabase / Neon** con SSL/TLS, corremos migraciones y cargamos un padrón ficticio de prueba.
  - **04 Backend Docker:** desplegamos el contenedor en **Render / Railway** configurando los secretos fuera de Git (`DATABASE_URL`, `PROGRAM_ID`, `FEE_PAYER_SECRET_KEY`).
  - **05 Frontend dApp (Next.js):** despliegue continuo desde GitHub en **Vercel / Cloudflare Pages** con HTTPS automático.
  - **06 Auditoría Pública:** verificamos en tiempo real todo el estado en `explorer.solana.com/?cluster=devnet` usando el `Program ID` o cada `Tx Hash`.
- **Transición:** *"Para cerrar la parte técnica, comparemos esta entrega académica con un entorno real y cómo mitigamos cada amenaza."*

### Slide 13 — Devnet vs. Mainnet-Beta y Modelo de Seguridad (18:00–19:00 · 1.0 min — *parte de 5 puntos*)
- **En pantalla:** Tabla comparativa a la izquierda (*Entorno Académico vs. Producción*) y panel de viñetas a la derecha (*Mitigación de Amenazas*).
- **Qué decir (dividir 30 s izquierda + 30 s derecha, sin leer cada celda):**
  - **Izquierda — Salto a Producción (25–30 s):** en Devnet operamos a costo **\$0**, con Phantom/Solflare, RPC gratuito, cédula de prueba + OTP y upgrade bajo multisig. En **Mainnet-Beta**, el costo sigue siendo mínimo (**~USD \$0.0005–\$0.002 por voto**), pero se escala a **Ledger (HSM) + Squads v4**, nodos RPC dedicados de alta disponibilidad, integración con **registro civil / biometría**, y auditoría externa antes de volver el contrato inmutable.
  - **Derecha — Mitigación de Amenazas (30 s):** resumir cómo el diseño neutraliza los 5 riesgos principales:
    1. *Admin deshonesto:* Multifirma $M$-de-$N$ impide cambios o cierres unilaterales.
    2. *Doble voto:* PDA `VoteReceipt` bloquea un segundo sufragio en Solana.
    3. *Votantes falsos:* verificación on-chain de `Merkle Proof` contra la raíz firmada.
    4. *Privacidad de cédula:* datos en PostgreSQL; on-chain solo `voter_hash`.
    5. *Alteración de código:* `Upgrade Authority` bajo control multifirma.
- **Transición:** *"Finalmente, presentamos la base académica y los estándares del ecosistema Solana que respaldan este diseño."*

### Slide 14 — Trabajos Relacionados y Referencias (19:00–20:00 · 1.0 min — *1 punto*)
- **En pantalla:** Dos columnas (`Base Académica` a la izquierda y `Ecosistema Solana` a la derecha) y cintillo oscuro de cierre abajo (*Muchas gracias*).
- **Qué decir:**
  - **Base Académica (izquierda):** nuestra arquitectura se fundamenta en el *Solana Whitepaper* de **Yakovenko (2018)** para PoH y ejecución paralela; en los requisitos formales de e-voting y conteo verificable de **Taş & Tanrıöver (2020)** y **McCorry et al. (2017)**; en la eliminación de autoridad central única planteada por **Hsiao et al. (2018)**; y en los **Árboles de Merkle (1988)** para validar el padrón en 32 bytes.
  - **Ecosistema Solana (derecha):** adoptamos los patrones probados de **Squads Protocol v4** (multifirma $M$-de-$N$ y control de `Upgrade Authority`), **SPL Governance / Realms** (votos únicos con PDAs y ventanas con `Clock`), **Anchor Framework** y la documentación oficial de **Solana** sobre transacciones patrocinadas (`Fee Payer`).
  - **Cierre:** leer la idea del cintillo inferior (*combinamos la integridad electoral de la literatura académica con PDAs, Fee Payer y Multifirma $M$-de-$N$ en Solana*), agradecer al jurado (*"Muchas gracias"*) y abrir espacio a preguntas.

---

## 4. Banco de Preguntas Frecuentes del Jurado (y quién responde)

1. **¿Cómo vota un ciudadano común si no tiene wallet ni criptomonedas?** *(Sugerido: Daniel Haro)*
   - *Respuesta:* Solo los miembros del Consejo Electoral (3–5 personas) usan wallets (Phantom/Solflare). El ciudadano se autentica con su identificación en el sistema, y gracias a la separación nativa de **Fee Payer** en Solana, una cuenta patrocinada paga los micro-centavos de gas de forma transparente.

2. **Si el votante entra con su cédula a un servidor web, ¿por qué usar Solana y no una base de datos normal?** *(Sugerido: Ronald Gómez o Daniel Haro)*
   - *Respuesta:* En una base de datos tradicional un administrador puede insertar votantes falsos o alterar resultados sin dejar rastro. Con Solana + Multifirma + Merkle Root: (a) nadie cambia reglas ni el padrón sin $M$-de-$N$ firmas, (b) el servidor no puede inventar votos porque fallaría la verificación del `Merkle Proof` on-chain, (c) la PDA `VoteReceipt` bloquea el doble voto en la blockchain, y (d) el conteo es público e inmutable.

3. **¿La cédula del votante queda visible en la blockchain?** *(Sugerido: Ronald Gómez)*
   - *Respuesta:* No. Los datos personales permanecen en PostgreSQL off-chain. En Solana solo se procesa `voter_hash = SHA256(documento + salt_elección)`, que no revela la identidad real del ciudadano.

4. **¿Qué pasa con el secreto del voto (que nadie vea por quién votó alguien o resultados parciales)?** *(Sugerido: Daniel Haro)*
   - *Respuesta:* Como base preliminar, separamos la identidad real mediante `voter_hash` y manejamos la auditoría transparente en tiempo real. Como extensión de privacidad en fases avanzadas, la arquitectura permite incorporar un esquema *Commit-Reveal* o cifrado por umbral (*Shamir Secret Sharing*) usando las mismas claves del Consejo Multifirma para descifrar votos solo tras el cierre de urnas.

5. **¿Qué pasa si un miembro del Consejo Electoral pierde su llave privada o renuncia?** *(Sugerido: Daniel Haro)*
   - *Respuesta:* Justamente para eso existe el umbral $M$-de-$N$ (por ejemplo, 2 de 3 o 3 de 5): la elección no se bloquea por la pérdida de 1 firmante, y los miembros restantes con quórum $M$ pueden aprobar una propuesta on-chain para rotar o reemplazar la llave comprometida.

6. **¿Cuánto cuesta desplegar y probar el sistema?** *(Sugerido: Ronald Gómez)*
   - *Respuesta:* \$0 en todo el proyecto académico: usamos **Localnet** para desarrollo y **Solana Devnet** (con SOL gratuitos del faucet oficial) junto con capas gratuitas de Vercel, Render/Railway y Supabase/Neon. En un escenario real en Mainnet-Beta, el costo por voto en Solana sería de fracciones de centavo de dólar (~USD \$0.0005–\$0.002).
