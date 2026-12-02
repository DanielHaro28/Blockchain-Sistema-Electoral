# Arquitectura Preliminar y Diagramas — Grupo 2

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Entrega:** Anteproyecto (3 de diciembre)  
**Cobertura de rúbrica:**
- Diagrama de bloque funcional de la solución preliminar (**3 puntos**)
- Diagrama de flujo de proceso para cada caso de uso — 1 por integrante (**6 puntos**)

---

## 1. Visión General de la Solución

El sistema busca resolver dos problemas críticos de la votación electrónica tradicional y de los contratos inteligentes centralizados:

1. **Escalabilidad y costo por voto (Solana):** Solana permite confirmaciones sub-segundo, alto rendimiento y comisiones mínimas, haciendo viable registrar votos de forma inmutable y auditable. Además, su mecanismo nativo de **Fee Payer (transacciones patrocinadas)** permite que **el votante no necesite wallet ni criptomonedas**: el ciudadano se identifica con su documento en el sistema y la tesorería electoral cubre el costo mínimo de la transacción.
2. **Eliminación del punto único de fallo administrativo (Multifirmas $M$-de-$N$):** Ninguna autoridad individual puede crear una elección, modificar el padrón, abrir o cerrar urnas ni actualizar el contrato inteligente. Todas las acciones críticas requieren la aprobación criptográfica de al menos **$M$ de $N$ miembros del Consejo Electoral** (por ejemplo, 2 de 3 o 3 de 5 entidades independientes: autoridad electoral, observadores y auditores técnicos).

> **Separación de roles respecto a las billeteras:**
> - **Consejo Electoral (firmantes multifirma):** Sí utilizan billeteras de Solana (**Phantom / Solflare**) para firmar propuestas y aprobaciones administrativas.
> - **Ciudadanos votantes:** **No** necesitan cuenta ni billetera de Solana. Se autentican con su identificación (cédula/DNI/carnet) en el sistema y Solana opera de forma transparente en segundo plano.

---

## 2. Diagrama de Bloque Funcional (3 puntos)

```mermaid
flowchart TB
    subgraph ACTORES["1. Capa de Usuarios y Actores"]
        direction LR
        CONSEJO["Consejo Electoral (N Firmantes)<br/>Wallets Phantom / Solflare"]
        VOTANTE["Ciudadano Votante<br/>Identificación personal (sin wallet)"]
        AUDITOR["Observadores y Ciudadanía<br/>Acceso público de solo lectura"]
    end

    subgraph FRONTEND["2. Capa de Presentación (dApp Web — Next.js + TypeScript)"]
        direction LR
        UI_ADMIN["Panel de Gobernanza Multifirma<br/>Crear / aprobar propuestas<br/>(@solana/wallet-adapter)"]
        UI_VOTO["Portal de Votación Electoral<br/>Autenticación, boleta y recibo QR"]
        UI_AUDIT["Tablero de Transparencia<br/>Resultados y estado en vivo"]
    end

    subgraph OFFCHAIN["3. Capa Off-Chain (Servicios Electorales — Node.js / Docker)"]
        direction LR
        AUTH["Servicio de Identidad y Padrón<br/>Valida cédula y genera voter_hash"]
        MERKLE["Motor de Árbol de Merkle<br/>Genera Merkle Root y Merkle Proofs"]
        RELAYER["Servicio Fee Payer (Relayer)<br/>Patrocina gas en SOL para votantes"]
        DB[("Base de Datos PostgreSQL<br/>Padrón ciudadano y auditoría off-chain")]
    end

    subgraph ONCHAIN["4. Capa On-Chain (Red Solana Devnet vía RPC)"]
        direction TB
        RPC["Nodo RPC Solana Devnet<br/>(Helius / RPC Oficial)"]
        subgraph PROGRAMA["Programa Electoral (Smart Contract — Rust / Anchor)"]
            MOD_MS["Módulo Multifirma (M-de-N)<br/>Propuestas, firmas y ejecución"]
            MOD_ELEC["Módulo de Ciclo Electoral<br/>Estados, candidatos y Merkle Root"]
            MOD_VOTE["Módulo de Votación y Escrutinio<br/>Valida Merkle Proof, Clock y PDA única"]
        end
        subgraph CUENTAS["Cuentas de Estado On-Chain (PDAs)"]
            direction LR
            PDA_MS["MultisigConfig<br/>y Proposal"]
            PDA_EL["Election y<br/>Candidate"]
            PDA_VR["VoteReceipt<br/>(election_id + voter_hash)"]
        end
        EXPLORER["Solana Explorer / Solscan<br/>Auditoría pública inmutable"]
    end

    CONSEJO --> UI_ADMIN
    VOTANTE --> UI_VOTO
    AUDITOR --> UI_AUDIT
    AUDITOR --> EXPLORER

    UI_ADMIN -->|"Transacciones firmadas"| RPC
    UI_VOTO -->|"1. Verifica identidad"| AUTH
    AUTH <--> DB
    AUTH --> MERKLE
    MERKLE -->|"Merkle Root (para consejo)"| UI_ADMIN
    MERKLE -->|"2. Merkle Proof + voter_hash"| UI_VOTO
    UI_VOTO -->|"3. Voto + prueba"| RELAYER
    RELAYER -->|"4. Tx patrocinada (Fee Payer)"| RPC
    UI_AUDIT -->|"Lectura directa de estado"| RPC

    RPC --> PROGRAMA
    MOD_MS --> PDA_MS
    MOD_ELEC --> PDA_EL
    MOD_VOTE --> PDA_VR
    MOD_VOTE --> PDA_EL
    CUENTAS -.-> EXPLORER
```

### Descripción de los Componentes Constitutivos

1. **Capa de Usuarios y Actores:**
   - **Consejo Electoral ($N$ firmantes):** Autoridades independientes que administran el proceso mediante esquema multifirma $M$-de-$N$.
   - **Ciudadano Votante:** Interactúa únicamente con su identificación personal a través del portal web o terminal de mesa electoral.
   - **Observadores y Ciudadanía:** Pueden consultar resultados en tiempo real y verificar transacciones directamente en Solana Explorer.
2. **Capa de Presentación (dApp Web):**
   - Desarrollada con **Next.js (React) y TypeScript**. Integra `@solana/wallet-adapter` para el panel administrativo del Consejo y una interfaz web tradicional (sin fricción cripto) para el votante.
3. **Capa Off-Chain (Servicios Electorales):**
   - **Servicio de Identidad y Padrón + PostgreSQL:** Almacena los datos personales sensibles **fuera de la blockchain**, verifica la identidad del votante y calcula un identificador determinístico (`voter_hash = SHA256(documento + salt_elección)`).
   - **Motor de Árbol de Merkle:** Construye el árbol de todos los `voter_hash` habilitados. Solo la raíz (`Merkle Root`, 32 bytes) se publica en Solana con aprobación multifirma; a cada votante se le entrega su prueba individual (`Merkle Proof`).
   - **Servicio Fee Payer (Relayer):** Cuenta fondeada por la tesorería multifirma que paga las micro-comisiones en SOL de las transacciones de voto para que el ciudadano vote con costo cero.
4. **Capa On-Chain (Solana Devnet):**
   - **Programa Electoral (Rust + Anchor):** Smart Contract que hace cumplir las reglas multifirma, el ciclo de vida de la elección (`Draft` → `Active` → `Closed` → `Finalized`), la verificación del `Merkle Proof` y el conteo atómico de votos.
   - **Cuentas de Estado (PDAs):**
     - `MultisigConfig`: Lista de llaves públicas del Consejo Electoral y umbral $M$.
     - `Proposal`: Acción propuesta pendiente de firmas, lista de aprobaciones, estado y fecha de expiración.
     - `Election`: Metadatos de la elección, ventana horaria (`start_ts`, `end_ts`), `merkle_root` del padrón y estado actual.
     - `Candidate`: Identificador, nombre y contador atómico de votos del candidato.
     - `VoteReceipt`: PDA derivada de `[b"vote", election_id, voter_hash]`. Su sola existencia bloquea matemáticamente el doble voto.

---

## 3. Diagrama de Flujo — Caso de Uso 1 (Integrante 1 — 3 puntos)

### Caso de Uso 1: Creación, Aprobación Multifirma ($M$-de-$N$) y Apertura de una Elección

- **Actor principal:** Miembros del Consejo Electoral (Proponente y Firmantes $1..N$).
- **Sistemas involucrados:** Panel de Gobernanza (dApp), Wallets (Phantom/Solflare), Motor Merkle, Programa Electoral en Solana.
- **Precondiciones:** Existe una cuenta `MultisigConfig` inicializada en Solana con $N$ firmantes y umbral $M$; el padrón oficial fue procesado para obtener su `Merkle Root`.
- **Postcondición:** La elección y sus candidatos quedan creados en estado `Active` (o `Scheduled` según fecha de inicio) y publicados de forma inmutable en Solana.

```mermaid
flowchart TD
    START(["Inicio: Consejo prepara nueva elección"]) --> A["Miembro Proponente conecta su wallet<br/>(Phantom / Solflare) en el Panel de Gobernanza"]
    A --> B["Ingresa parámetros de la elección:<br/>título, fechas inicio/fin, candidatos y Merkle Root del padrón"]
    B --> C["Firma y envía transacción create_proposal a Solana"]
    C --> D{"¿La wallet pertenece a<br/>MultisigConfig?"}
    D -- "No" --> ERR1["Programa revierte transacción:<br/>Error UnauthorizedSigner"]
    ERR1 --> END_FAIL(["Fin: Propuesta rechazada"])
    D -- "Sí" --> E["Programa crea cuenta PDA Proposal<br/>Estado: Pending | Firmas: 1 / M"]
    E --> F["Se notifica a los demás miembros<br/>del Consejo Electoral"]
    F --> G["Otro miembro del Consejo revisa parámetros<br/>y firma transacción approve_proposal"]
    G --> H{"¿Es miembro válido,<br/>no ha firmado antes y<br/>no expiró el plazo?"}
    H -- "No (expiró)" --> EXP["Propuesta marcada como Expired"]
    EXP --> END_FAIL
    H -- "No (inválido / duplicado)" --> ERR2["Programa revierte transacción:<br/>Error InvalidOrDuplicateApproval"]
    ERR2 --> G
    H -- "Sí" --> I["Programa registra la firma<br/>e incrementa contador de aprobaciones"]
    I --> J{"¿Aprobaciones >= Umbral M?"}
    J -- "No" --> F
    J -- "Sí" --> K["Propuesta pasa a estado Approved<br/>y ejecuta create_and_open_election"]
    K --> L["Programa crea cuentas PDA:<br/>Election (con Merkle Root y horario)<br/>y cuentas Candidate (votos = 0)"]
    L --> M["Estado de Election = Active<br/>Se emite evento on-chain público"]
    M --> END_OK(["Fin: Elección abierta y visible<br/>en Portal de Votación y Solana Explorer"])
```

---

## 4. Diagrama de Flujo — Caso de Uso 2 (Integrante 2 — 3 puntos)

### Caso de Uso 2: Emisión de Voto Verificado sin Gas y Cierre/Escrutinio Multifirma

- **Actor principal:** Ciudadano Votante (y Consejo Electoral al cierre).
- **Sistemas involucrados:** Portal de Votación (dApp), Servicio de Identidad/Padrón, Motor Merkle, Servicio Fee Payer (Relayer), Programa Electoral en Solana.
- **Precondiciones:** La elección fue aprobada por el Consejo Multifirma y está en estado `Active` dentro del horario oficial; la cuenta `Fee Payer` cuenta con fondos en SOL (Devnet).
- **Postcondición:** El voto queda contabilizado atómicamente en Solana, la PDA `VoteReceipt` impide un segundo voto del mismo ciudadano, y se entrega un comprobante auditable.

```mermaid
flowchart TD
    START(["Inicio: Ciudadano accede al Portal de Votación"]) --> A["Ingresa su identificación personal<br/>(cédula / carnet + verificación OTP o mesa)"]
    A --> B["Servicio de Identidad valida documento<br/>contra el padrón en PostgreSQL"]
    B --> C{"¿Ciudadano autenticado<br/>y habilitado en el padrón?"}
    C -- "No" --> ERR1["Sistema muestra aviso:<br/>Usuario no habilitado para esta elección"]
    ERR1 --> END_NO(["Fin: Acceso denegado"])
    C -- "Sí" --> D["Backend calcula voter_hash determinístico<br/>y genera Merkle Proof individual"]
    D --> E["Portal muestra boleta oficial<br/>con los candidatos registrados en Solana"]
    E --> F["Votante selecciona candidato<br/>y confirma su voto"]
    F --> G["Frontend construye instrucción cast_vote<br/>(election_id, candidate_id, voter_hash, merkle_proof)<br/>y la envía al Servicio Fee Payer"]
    G --> H["Servicio Fee Payer co-firma únicamente<br/>para pagar el gas en SOL y envía la Tx a Solana"]
    H --> I{"Validación 1 en Solana:<br/>¿Elección Active y dentro<br/>del horario (Clock sysvar)?"}
    I -- "No" --> ERR2["Programa revierte Tx:<br/>Error ElectionNotActive"]
    ERR2 --> END_ERR(["Fin: Voto rechazado"])
    I -- "Sí" --> J{"Validación 2 en Solana:<br/>¿Merkle Proof coincide con<br/>el Merkle Root aprobado?"}
    J -- "No" --> ERR3["Programa revierte Tx:<br/>Error InvalidMerkleProof"]
    ERR3 --> END_ERR
    J -- "Sí" --> K{"Validación 3 en Solana:<br/>¿Ya existe la PDA VoteReceipt<br/>(election_id + voter_hash)?"}
    K -- "Sí (doble voto)" --> ERR4["Programa revierte Tx:<br/>Error AlreadyVoted"]
    ERR4 --> END_ERR
    K -- "No (voto único)" --> L["Programa crea PDA VoteReceipt<br/>e incrementa atómicamente Candidate.votes += 1"]
    L --> M["Solana confirma la transacción<br/>y retorna firma (Tx Hash)"]
    M --> N["Portal muestra recibo con QR / Tx Hash<br/>verificable en Solana Explorer"]
    N --> O["Al finalizar el horario:<br/>Consejo Multifirma (M-de-N) ejecuta finalize_election<br/>para sellar oficialmente el escrutinio público"]
    O --> END_OK(["Fin: Voto registrado y escrutinio auditable"])
```

---

## 5. Resumen del Modelo de Seguridad (para defender preguntas)

| Amenaza Electoral | Cómo la mitiga esta arquitectura |
|---|---|
| Un administrador modifica reglas o cierra urnas a conveniencia | **Multifirma $M$-de-$N$**: ninguna instrucción administrativa se ejecuta con una sola firma. |
| Un ciudadano intenta votar dos veces | **PDA determinística `VoteReceipt(election_id, voter_hash)`**: Solana rechaza la creación de una cuenta ya existente. |
| El servidor intenta inyectar votantes falsos | **Verificación on-chain de `Merkle Proof`** contra el `Merkle Root` previamente aprobado por el Consejo Multifirma. |
| Exposición de cédulas en la blockchain pública | Las cédulas nunca se suben a Solana; solo se usa `voter_hash = SHA256(documento + salt)`. |
| Barrera de entrada para votantes sin cripto | **Fee Payer patrocinado**: solo el Consejo Electoral usa wallets; el votante opera con su identificación y 0 SOL. |
| Alteración posterior del Smart Contract | La `Upgrade Authority` del programa se transfiere a la cuenta Multifirma (o se congela como inmutable antes de abrir la elección). |
