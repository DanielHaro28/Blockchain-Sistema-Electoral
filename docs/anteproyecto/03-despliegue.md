# Estrategia y Arquitectura de Despliegue — Grupo 2

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Cobertura de rúbrica:** Explicación de la manera en que será realizado el despliegue de todos los componentes (**5 puntos**)

---

## 1. Estrategia por Entornos

El proyecto sigue un flujo progresivo de despliegue en tres niveles, logrando un **costo de \$0** durante todo el desarrollo y demostración académica:

1. **Entorno de Desarrollo — Localnet (`solana-test-validator` + Docker Compose):**
   - Cada integrante ejecuta un nodo local de Solana en su equipo con SOL ficticios ilimitados, junto con el backend y PostgreSQL en contenedores Docker.
   - Se ejecutan aquí las pruebas unitarias y de integración (`anchor test`) antes de publicar cambios.
2. **Entorno de Demostración y Entrega — Solana Devnet (Nube + Red Pública de Pruebas):**
   - **Por qué Devnet y no Testnet:** En el ecosistema Solana, *Testnet* se dedica a pruebas de estrés e infraestructura de validadores (y puede reiniciarse), mientras que **Devnet** es la red pública oficial para desarrolladores de dApps y Smart Contracts.
   - Utiliza **SOL de prueba sin valor real** obtenidos mediante el faucet oficial (`faucet.solana.com` o `solana airdrop`), permitiendo demostrar el sistema completo en vivo con wallets reales (Phantom/Solflare en modo Devnet) y verificación pública en Solana Explorer.
3. **Consideraciones para Producción Real — Mainnet-Beta (Proyección):**
   - No se emplea en el proyecto universitario por requerir SOL reales, pero se documentan los ajustes necesarios para un despliegue electoral real (auditoría de seguridad del Smart Contract, hardware wallets tipo Ledger para el Consejo, nodos RPC dedicados y congelamiento de `Upgrade Authority`).

---

## 2. Diagrama de Despliegue de Componentes

```mermaid
flowchart LR
    subgraph DEV["Entorno de Desarrollo (Local)"]
        REPO["Repositorio GitHub<br/>(Código + CI/CD)"]
        LOCAL["Localnet (solana-test-validator)<br/>+ Docker Compose"]
        LOCAL -->|"git push (main)"| REPO
    end

    subgraph CLOUD_FE["Nube Frontend"]
        VERCEL["Vercel / Cloudflare Pages<br/>dApp Next.js (HTTPS)<br/>Vars: PROGRAM_ID, RPC_URL, API_URL"]
    end

    subgraph CLOUD_BE["Nube Backend y Datos"]
        PAAS["Render / Railway / Fly.io<br/>Contenedor Docker: API Node.js<br/>(Identidad + Merkle + Fee Payer)"]
        PG[("Supabase / Neon<br/>PostgreSQL Administrado<br/>(Padrón Off-Chain)")]
        PAAS <-->|"TLS / SSL"| PG
    end

    subgraph SOLANA["Red Pública Solana Devnet"]
        RPC["Proveedor RPC Devnet<br/>(Helius Free Tier / api.devnet.solana.com)"]
        SC["Programa Electoral Desplegado<br/>(Bytecode SBF + Program ID)<br/>Upgrade Authority = Multisig"]
        ACCS["Cuentas On-Chain (PDAs)<br/>MultisigConfig, Proposal,<br/>Election, Candidate, VoteReceipt"]
        EXP["Solana Explorer (Devnet)<br/>Auditoría Pública"]
        RPC --> SC
        SC --> ACCS
        ACCS -.-> EXP
    end

    REPO -->|"CI/CD Automático"| VERCEL
    REPO -->|"Build Imagen Docker"| PAAS
    REPO -->|"anchor build & deploy"| SC

    VERCEL -->|"HTTPS REST"| PAAS
    VERCEL -->|"JSON-RPC (Consejo y lectura)"| RPC
    PAAS -->|"Tx Patrocinada (Fee Payer)"| RPC
```

---

## 3. Procedimiento de Despliegue por Componente

### Componente 1: Smart Contract (Programa Electoral en Solana Devnet)
1. **Compilación:** Se compila el código Rust/Anchor a bytecode BPF/SBF con `anchor build`, generando el binario `.so` y el archivo de interfaz `idl.json`.
2. **Fondeo de cuenta de despliegue:** Se obtienen SOL de prueba en Devnet (`faucet.solana.com` / `solana airdrop`) para cubrir el *rent* reembolsable de la cuenta del programa (~2 a 4 SOL de prueba).
3. **Publicación en Devnet:** Se ejecuta `anchor deploy --provider.cluster devnet`, obteniendo un `Program ID` público e inmutable.
4. **Aseguramiento de gobernanza (`Upgrade Authority`):** Una vez desplegado y verificado, la autoridad de actualización del programa (`solana program set-upgrade-authority`) se transfiere a la cuenta **Multifirma**, garantizando que ni siquiera el desarrollador pueda modificar el contrato sin aprobación $M$-de-$N$ del Consejo Electoral.

### Componente 2: Inicialización del Consejo Multifirma y Tesorería Fee Payer
1. Cada uno de los $N$ miembros del Consejo configura su billetera (**Phantom** o **Solflare**) en modo **Solana Devnet**.
2. Se ejecuta la transacción inicial `initialize_multisig` registrando las $N$ llaves públicas y el umbral $M$ en la cuenta `MultisigConfig`.
3. Se fondea con SOL de Devnet la cuenta **Fee Payer** (cuya llave operativa reside protegida como secreto en el servidor del Relayer) para patrocinar las transacciones de los votantes.

### Componente 3: Base de Datos PostgreSQL (Padrón Off-Chain)
1. Se aprovisiona una instancia administrada de **PostgreSQL** (en **Supabase** o **Neon**, capa gratuita) con conexión cifrada mediante SSL/TLS.
2. Se aplican las migraciones de esquema (tablas de ciudadanos habilitados, elecciones y registro auxiliar de autenticación) y se carga un padrón de prueba ficticio para la demostración.

### Componente 4: Backend Electoral (API de Identidad, Merkle y Fee Payer)
1. El servicio Node.js se empaqueta en un **Dockerfile** reproducible.
2. Se despliega en una plataforma PaaS (**Render**, **Railway** o **Fly.io**) conectada al repositorio de GitHub.
3. Se inyectan de forma segura las variables de entorno (nunca guardadas en Git):
   - `DATABASE_URL` (conexión SSL a PostgreSQL)
   - `SOLANA_RPC_URL` (endpoint Devnet de Helius o Solana oficial)
   - `PROGRAM_ID` (dirección del contrato desplegado)
   - `FEE_PAYER_SECRET_KEY` (llave de la cuenta patrocinadora de gas)
   - `ELECTION_HASH_SALT` (sal criptográfica para derivar `voter_hash`)

### Componente 5: Frontend (dApp Web)
1. El proyecto **Next.js** se conecta desde GitHub a **Vercel** (o **Cloudflare Pages**) habilitando despliegue continuo (CI/CD) en cada actualización de la rama principal.
2. Se configuran las variables públicas:
   - `NEXT_PUBLIC_SOLANA_NETWORK=devnet`
   - `NEXT_PUBLIC_RPC_URL`
   - `NEXT_PUBLIC_PROGRAM_ID`
   - `NEXT_PUBLIC_API_URL`
3. El sitio queda disponible mediante HTTPS con certificado SSL automático.

### Componente 6: Verificación y Monitoreo Público
- Toda transacción emitida (propuestas multifirma, aprobaciones, apertura de elección, votos y cierre) queda auditable en tiempo real en `https://explorer.solana.com/?cluster=devnet` buscando el `Program ID` o el hash del recibo entregado al votante.

---

## 4. Comparativa: Entorno Académico (Devnet) vs. Escenario Real (Mainnet-Beta)

| Aspecto | Despliegue del Proyecto (Devnet) | Despliegue en Producción Real (Mainnet-Beta) |
|---|---|---|
| **Red Blockchain** | Solana Devnet (SOL de prueba) | Solana Mainnet-Beta (SOL reales) |
| **Costo de infraestructura** | **\$0** (capas gratuitas + faucet) | Bajo (~USD \$0.0005–\$0.002 por voto + servidor dedicado) |
| **Wallets del Consejo** | Phantom / Solflare en navegador | Hardware Wallets (**Ledger** / HSM) + Squads v4 auditado |
| **Proveedor RPC** | RPC oficial Devnet / Helius Free | Nodos RPC dedicados con alta disponibilidad y balanceo |
| **Identidad del votante** | Cédula de prueba + OTP simulado | Integración con registro civil oficial / biometría en mesa |
| **Seguridad del contrato** | Pruebas Anchor + `Upgrade Authority` en Multisig | Auditoría externa independiente + contrato inmutable antes de votar |
