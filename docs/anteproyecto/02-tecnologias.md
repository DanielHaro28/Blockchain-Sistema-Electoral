# Stack Tecnológico — Grupo 2

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Cobertura de rúbrica:** Explicación de cada una de las tecnologías que serán utilizadas (**5 puntos**)

---

## 1. Capa Blockchain y Contratos Inteligentes

### Solana
- **Qué es:** Blockchain de capa 1 de alto rendimiento basada en **Proof of History (PoH)** combinada con **Tower BFT** (Proof of Stake).
- **Rol en el proyecto:** Actúa como libro mayor inmutable y motor de ejecución donde residen las reglas de gobernanza multifirma, el padrón resumido (`Merkle Root`), el registro anti-doble voto y el conteo público de votos.
- **Por qué se elige frente a otras blockchains (ej. Ethereum):**
  - **Alto rendimiento y baja latencia:** Confirmaciones sub-segundo, evitando cuellos de botella en jornadas con miles de votos concurrentes.
  - **Comisiones mínimas:** Costos de transacción de fracciones de centavo (~0.000005 SOL), haciendo económicamente viable el patrocinio total del voto.
  - **Modelo de cuentas y PDAs (Program Derived Addresses):** Permite derivar direcciones determinísticas por votante y elección para garantizar **1 persona = 1 voto** a nivel de protocolo.
  - **Separación nativa de `Fee Payer`:** Permite que la tesorería electoral pague el gas sin que el ciudadano tenga cuenta en Solana ni criptomonedas.

### Rust
- **Qué es:** Lenguaje de programación de sistemas compilado, enfocado en rendimiento y seguridad de memoria sin recolector de basura.
- **Rol en el proyecto:** Lenguaje con el que se desarrolla el Smart Contract (Programa de Solana), compilado a bytecode SBF (*Solana Binary Format*).
- **Por qué se elige:** Es el lenguaje principal y mejor soportado del ecosistema Solana; su sistema estricto de tipos y *ownership* reduce errores críticos de memoria y desbordamientos aritméticos en contratos financieros o electorales.

### Anchor Framework
- **Qué es:** Framework estándar de desarrollo para programas en Solana (equivalente a Hardhat/Foundry en el mundo EVM).
- **Rol en el proyecto:** Estructura el Smart Contract electoral, valida automáticamente cuentas, firmantes y semillas de PDAs, y genera el archivo **IDL (Interface Definition Language)** para conectar el frontend y backend de forma tipada.
- **Por qué se elige:** Elimina código repetitivo propenso a vulnerabilidades (como *missing signer checks* o *account substitution attacks*) y facilita pruebas integradas rápidas.

---

## 2. Capa de Gobernanza Multifirma

### Multifirma $M$-de-$N$ (Módulo Anchor / Referencia Squads Protocol v4)
- **Qué es:** Mecanismo criptográfico donde una acción administrativa requiere la aprobación independiente de al menos **$M$ de un total de $N$ firmantes autorizados** (por ejemplo, 2 de 3 o 3 de 5 miembros del Consejo Electoral).
- **Rol en el proyecto:** Protege todas las operaciones sensibles del ciclo electoral:
  - Crear elecciones y fijar candidatos.
  - Publicar el `Merkle Root` del padrón oficial.
  - Abrir, pausar por emergencia o finalizar oficialmente el escrutinio.
  - Administrar la `Upgrade Authority` del Smart Contract y los fondos de la tesorería del *Fee Payer*.
- **Enfoque de implementación:** Se implementará un módulo multifirma propio en Anchor (cuentas `MultisigConfig` y `Proposal`) para tener control total y trazabilidad académica, tomando como referencia de industria la arquitectura de **Squads Protocol v4** (estándar de multifirmas en producción sobre Solana).

---

## 3. Billeteras y Librerías Web3

### Phantom y Solflare
- **Qué son:** Billeteras nativas no-custodiales del ecosistema Solana (extensiones de navegador y aplicaciones móviles) con soporte nativo para **Solana Devnet**.
- **Rol en el proyecto:** Utilizadas **exclusivamente por los miembros del Consejo Electoral** para firmar propuestas y aprobaciones multifirma.
- **Por qué no MetaMask:** MetaMask fue diseñada para redes EVM (Ethereum); las billeteras nativas de Solana ofrecen integración directa con Devnet, cuentas múltiples para probar los $N$ firmantes y compatibilidad nativa con el adaptador oficial.

### `@solana/web3.js`, `@coral-xyz/anchor` y `@solana/wallet-adapter`
- **Qué son:** Librerías oficiales en TypeScript/JavaScript para interactuar con nodos RPC de Solana, invocar instrucciones definidas en el IDL de Anchor y conectar billeteras desde el navegador.
- **Rol en el proyecto:**
  - En el **Frontend**, permiten que el Consejo Electoral conecte Phantom/Solflare y que el tablero público lea resultados on-chain en tiempo real.
  - En el **Backend (Relayer)**, construyen y co-firman transacciones patrocinadas (*Fee Payer*).

---

## 4. Capa Frontend (dApp Web)

### Next.js (React) + TypeScript + Tailwind CSS
- **Qué son:** Framework moderno de React con renderizado híbrido, tipado estático (TypeScript) y utilidades de diseño responsivo (Tailwind CSS).
- **Rol en el proyecto:** Implementa tres interfaces dentro de una sola aplicación web:
  1. **Panel del Consejo Electoral (Multifirma):** Creación y firma de propuestas.
  2. **Portal del Votante:** Inicio de sesión con identificación personal, selección de candidato y emisión de recibo verificable (QR / hash de transacción).
  3. **Portal de Transparencia:** Visualización pública de actas, estado de la elección y enlaces directos a Solana Explorer.

---

## 5. Capa Off-Chain, Padrón y Criptografía Auxiliar

### Node.js (Express / Fastify) + TypeScript
- **Qué es:** Entorno de ejecución de JavaScript/TypeScript del lado del servidor.
- **Rol en el proyecto:** Expone la API REST del servicio electoral encargado de:
  - Autenticar ciudadanos por su identificación personal.
  - Generar los `voter_hash` y las pruebas de inclusión (*Merkle Proofs*).
  - Operar el servicio **Fee Payer (Relayer)** que co-firma el pago de gas en SOL.
- **Por qué se elige:** Permite compartir tipos e IDL de Anchor en TypeScript entre frontend y backend sin duplicar lógica.

### PostgreSQL
- **Qué es:** Sistema gestor de bases de datos relacional robusto y de código abierto.
- **Rol en el proyecto:** Almacena el padrón electoral (identificaciones y estado de habilitación) **fuera de la blockchain**, garantizando que ningún dato personal quede expuesto públicamente en Solana.

### Árboles de Merkle (`SHA-256` / `keccak256`)
- **Qué es:** Estructura de datos criptográfica en árbol donde cada hoja es el hash de un votante habilitado y la raíz (`Merkle Root`) resume de forma única todo el padrón en 32 bytes.
- **Rol en el proyecto:**
  - Reduce drásticamente el costo de almacenamiento (*rent*) en Solana: en vez de subir miles de registros, solo se guarda una raíz de 32 bytes.
  - Permite que el Smart Contract verifique matemáticamente que un votante pertenece al padrón oficial sin confiar ciegamente en el backend.

---

## 6. Herramientas de Desarrollo, Pruebas y DevOps

| Herramienta | Propósito en el proyecto |
|---|---|
| **Solana CLI & Anchor CLI** | Compilación del programa (`anchor build`), manejo de keypairs, airdrops de Devnet y despliegue (`anchor deploy`). |
| **`solana-test-validator` (Localnet)** | Nodo local de Solana para desarrollo rápido con SOL de prueba ilimitados y tests automatizados (Mocha/Chai o Vitest). |
| **Docker & Docker Compose** | Empaquetado reproducible del backend y PostgreSQL para desarrollo local y despliegue en la nube. |
| **Git & GitHub / GitHub Actions** | Control de versiones colaborativo e integración/despliegue continuo (CI/CD). |
| **Solana Explorer / Solscan (Devnet)** | Herramientas externas de auditoría para inspeccionar el `Program ID`, las PDAs y cada transacción de voto en vivo. |

---

## 7. Resumen Visual (para diapositiva)

| Capa | Tecnologías Principales | Función Clave |
|---|---|---|
| **Blockchain / SC** | Solana, Rust, Anchor | Registro inmutable, PDAs anti-doble voto, bajo costo |
| **Multifirmas** | Módulo Multisig $M$-de-$N$ (ref. Squads v4) | Gobernanza colegiada sin punto único de fallo |
| **Wallets / Web3** | Phantom, Solflare, `@solana/web3.js`, Wallet Adapter | Firma del Consejo Electoral y lectura RPC |
| **Frontend** | Next.js, React, TypeScript, Tailwind CSS | Panel Consejo, Portal Votante y Tablero Público |
| **Off-Chain** | Node.js, PostgreSQL, Árboles de Merkle, Fee Payer | Identidad privada, pruebas de padrón y voto sin gas |
| **DevOps / QA** | Localnet, Solana Devnet, Docker, GitHub Actions | Pruebas reproducibles y despliegue automatizado |
