# Guía de Exposición y Estudio — Daniel Haro (Grupo 2)

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Expositor:** **Daniel Haro** — Parte 1 (**Slides 1–6 · 0:00 a 10:00 · 10 minutos**)  
**Compañero de equipo:** **Ronald Gómez** — Parte 2 (**Slides 7–14 · 10:00 a 20:00 · 10 minutos**)  
**Archivo fuente del guion:** `docs/anteproyecto/05-guion-exposicion.md`

---

## Resumen Rápido de tus Láminas y Evaluación

| Slide | Tema | Tiempo | Puntos | Idea central |
|:---:|---|---:|---:|---|
| **1** | Portada, El Problema y Nuestra Propuesta | 0:00–1:30 (1.5 min) | Contexto | Punto único de fallo + barrera cripto vs. Solana + Multifirma $M$-de-$N$ + 0 SOL |
| **2** | ¿Quién usa Wallet y quién NO? | 1:30–2:30 (1.0 min) | Contexto | Solo el Consejo usa wallet; votante usa cédula; observadores solo lectura |
| **3** | Diagrama de Bloque Funcional (4 Capas) | 2:30–4:30 (2.0 min) | **3 pts** | Actores → dApp Web → Off-Chain (ID, Merkle, Fee Payer) → Solana Devnet (RPC, Contrato, 5 PDAs) |
| **4** | Tecnologías On-Chain: Solana, Rust y Anchor | 4:30–5:45 (1.25 min) | **Parte de 5 pts** | PoH + Tower BFT, bytecode SBF en Rust, validación declarativa e IDL en Anchor |
| **5** | Multifirma $M$-de-$N$ y Billeteras Nativas | 5:45–7:00 (1.25 min) | **Parte de 5 pts** | Módulo Multisig (ref. Squads v4), Phantom/Solflare (por qué no MetaMask), SDK Web3 TS |
| **6** | Caso de Uso 1: Creación y Apertura Multifirma | 7:00–10:00 (3.0 min) | **3 de 6 pts** | `create_proposal` → `approve_proposal` → quórum $M$ → `create_and_open_election` |

---

## Parte 1: Guion de tu Exposición (Slides 1 a 6 · 0:00 a 10:00)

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

## Parte 2: Conceptos Técnicos Estudiados (Preguntas de esta Sesión)

### 1. ¿Qué es un PDA (*Program Derived Address*)?
Un **PDA** (*Dirección Derivada de Programa*) es una **cuenta de almacenamiento en Solana controlada exclusivamente por un Smart Contract (programa)**, cuya dirección se calcula de forma determinística a partir de unas semillas (`seeds`), el ID del programa y un *bump*.

- **Separación de código y datos:** en Solana, el programa solo contiene lógica; los datos del estado viven en cuentas aparte (PDAs).
- **No tiene clave privada:** al derivarse, Solana garantiza matemáticamente que la dirección quede fuera de la curva criptográfica Ed25519. Por eso **ninguna persona ni wallet externa tiene clave privada para modificarla**; solo el programa propietario puede crearla y escribir en ella.
- **Es determinística (como una llave primaria):** conociendo el ID del programa y las `seeds`, siempre se obtiene exactamente la misma dirección en tiempo constante $O(1)$.

**Las 5 PDAs de nuestro proyecto:**
1. `MultisigConfig`: lista de llaves públicas del Consejo Electoral y umbral $M$.
2. `Proposal`: acción propuesta, firmas recolectadas, estado y fecha de expiración.
3. `Election`: metadatos de la elección, ventana horaria (`start_ts`, `end_ts`), `merkle_root` del padrón y estado (`Draft` → `Active` → `Closed` → `Finalized`).
4. `Candidate`: identificador, nombre y contador atómico de votos del candidato.
5. `VoteReceipt`: PDA derivada con las semillas `[b"vote", election_id, voter_hash]`. Al votar por primera vez, se crea esta cuenta; si alguien intenta votar una segunda vez en la misma elección, las semillas apuntan exactamente a la misma dirección ya existente y **Solana revierte la transacción automáticamente (`AlreadyVoted`)**.

> **Respuesta corta para el jurado:**  
> *"Un PDA es una cuenta de estado en Solana cuya dirección se deriva de forma determinística desde el Smart Contract usando semillas y que no tiene clave privada, por lo que solo el código del contrato puede modificarla. En nuestro sistema, la PDA `VoteReceipt` se genera con el ID de la elección y el hash del votante; así, si alguien intenta votar dos veces, apunta a la misma dirección ya existente y Solana rechaza el segundo voto automáticamente."*

---

### 2. ¿Qué significa "ingresa por el Nodo RPC (Helius / Oficial)"?
- **RPC (*Remote Procedure Call*):** es la **puerta de entrada o API JSON-RPC** que conecta nuestra aplicación (que no corre un nodo completo de Solana) con la red de validadores.
- **Dos funciones principales:**
  1. **Escritura:** recibe transacciones firmadas y las envía a los validadores para que ejecuten el Programa Electoral.
  2. **Lectura:** permite consultar en tiempo real el estado guardado en las cuentas PDA (como los votos de cada candidato).
- **¿Por qué dice "(Helius / Oficial)"?**
  - **RPC Oficial (`api.devnet.solana.com`):** gratuito y público, pero con límites estrictos de peticiones (*rate limits*) que pueden saturarse en una demo.
  - **Helius (Free Tier):** proveedor especializado de infraestructura RPC para Solana; su capa gratuita ofrece mayor estabilidad y velocidad en Devnet (en Mainnet-Beta de producción se usan nodos RPC dedicados de alta disponibilidad).
- **¿Quiénes se conectan al Nodo RPC?**
  1. **Panel del Consejo (Frontend):** envía propuestas y aprobaciones multifirma firmadas con Phantom/Solflare.
  2. **Fee Payer / Relayer (Backend):** envía las transacciones de voto patrocinadas.
  3. **Tablero Público (Frontend):** lee los resultados directamente desde Solana.
- **Seguridad:** el Nodo RPC es solo un mensajero; no puede alterar votos ni falsificar firmas porque todo va firmado criptográficamente y se verifica en **Solana Explorer**.

> **Respuesta corta para el jurado:**  
> *"El Nodo RPC es el puente o API que conecta nuestra aplicación con la red Solana para enviar transacciones y leer el estado de las cuentas. Usamos el RPC oficial de Devnet o el plan gratuito de Helius porque Helius nos da mayor estabilidad y menos límites de peticiones durante las pruebas y la demo."*

---

### 3. ¿Qué es PoH y BFT y cómo se combinan en Solana?
- **PoH (*Proof of History* — Prueba de Historia):** **no es un consenso aparte, sino un reloj criptográfico descentralizado**. Ejecuta una cadena continua y secuencial de hashes **SHA-256** (la salida de cada hash es la entrada del siguiente). Al insertar eventos en esa cadena, queda una prueba matemática verificable en paralelo de **en qué orden exacto ocurrió cada transacción y cuánto tiempo transcurrió**, sin que los validadores pierdan tiempo sincronizando sus relojes.
- **BFT (*Byzantine Fault Tolerance* — Tolerancia a Fallas Bizantinas):** propiedad de un sistema distribuido para alcanzar consenso sobre un estado único aunque hasta menos de $1/3$ de los nodos fallen o actúen maliciosamente. En Solana se implementa como **Tower BFT** sobre **Proof of Stake (PoS)** (los validadores votan ponderados por su *stake*).
- **Cómo se combinan:**
  1. **PoH ordena el tiempo y los turnos (*slots*) por adelantado**, eliminando las rondas pesadas de comunicación que los algoritmos BFT clásicos necesitan para acordar el orden.
  2. **Tower BFT vota apoyándose en ese reloj**, usando bloqueos exponenciales (*lockouts*) que hacen económicamente inviable revertir bloques confirmados.
- **Beneficio directo en nuestro proyecto:** bloques de ~400 ms, confirmaciones sub-segundo para soportar miles de votos concurrentes, comisiones mínimas (~0.000005 SOL) y un reloj confiable (`Clock` sysvar) para validar `start_ts` y `end_ts`.

> **Respuesta corta para el jurado:**  
> *"PoH no es un consenso aparte, sino un reloj criptográfico basado en hashes secuenciales que establece el orden exacto de las transacciones antes de consensuar. Tower BFT es el algoritmo de consenso tolerante a fallas bizantinas (sobre Proof of Stake) que usa ese reloj de PoH para que los validadores voten sin perder tiempo sincronizándose. Juntos permiten confirmaciones sub-segundo y costos mínimos, lo que hace viable un sistema electoral concurrente y patrocinado."*

---

### 4. ¿Qué es un IDL (*Interface Definition Language*)?
- Al compilar el Smart Contract de Rust con Anchor (`anchor build`), Anchor genera automáticamente un archivo **JSON** (y definiciones de tipos para TypeScript) llamado **IDL**.
- Describe con exactitud qué **instrucciones** existen, qué **parámetros** reciben, qué **cuentas (PDAs)** esperan, cómo se estructuran sus datos y qué **errores** pueden devolver (como `UnauthorizedSigner`).
- **Analogías:** es el equivalente al **ABI** en Ethereum/Solidity o a una especificación **OpenAPI / Swagger** generada automáticamente desde el código.
- **Rol en el proyecto:** conecta nuestro Smart Contract en **Rust** con nuestro **Frontend (Next.js)** y **Backend/Relayer (Node.js)** en **TypeScript** usando `@coral-xyz/anchor`, garantizando comunicación tipada y sin duplicar definiciones.

> **Respuesta corta para el jurado:**  
> *"El IDL (Interface Definition Language) es un archivo JSON con definición de tipos que Anchor genera automáticamente al compilar el contrato en Rust —equivalente al ABI de Ethereum o a un Swagger en APIs—. Describe las instrucciones, cuentas y errores del Smart Contract para que nuestro Frontend y Backend en TypeScript se comuniquen con Solana de forma segura y tipada sin duplicar lógica."*

---

### 5. ¿Qué es la `Upgrade Authority`?
- En Solana, a diferencia de Ethereum, los programas desplegados son **actualizables por defecto** para facilitar correcciones. La **`Upgrade Authority`** es la llave o cuenta que tiene permiso exclusivo para modificar o reemplazar el bytecode SBF del Smart Contract ya desplegado.
- **El riesgo:** si queda en la wallet personal de un solo desarrollador, esa persona podría alterar el código en secreto durante la elección.
- **Cómo lo controlamos en el proyecto:**
  1. **En Devnet (entrega académica):** tras ejecutar `anchor deploy`, transferimos la `Upgrade Authority` a la cuenta **Multifirma $M$-de-$N$** del Consejo Electoral mediante `solana program set-upgrade-authority` (patrón inspirado en **Squads Protocol v4**). Así nadie puede cambiar el contrato sin quórum del Consejo.
  2. **En Mainnet-Beta (producción real):** tras auditoría externa y antes de abrir las urnas, la `Upgrade Authority` se revoca/congela definitivamente (`--final`), dejando el contrato **100 % inmutable**.

> **Respuesta corta para el jurado:**  
> *"En Solana los programas son actualizables por defecto y la `Upgrade Authority` es la llave que autoriza cambiar su código on-chain. Para evitar que el desarrollador o un administrador modifique el contrato unilateralmente, transferimos esa autoridad a la cuenta Multifirma M-de-N del Consejo Electoral —y en una elección real en Mainnet se congela por completo antes de abrir las urnas para hacer el contrato inmutable."*

---

### 6. ¿Qué es `Fee Payer`, qué es `Relayer` y de quién debe ser la cuenta?
- **Fee Payer (pagador de comisiones):** capacidad nativa de Solana que separa en cada transacción quién ejecuta la instrucción y qué cuenta paga el gas (`feePayer`), haciendo posible la votación **sin wallet y con 0 SOL** para el ciudadano.
- **Relayer (el servicio retransmisor):** componente de backend en Node.js que recibe el voto del Portal del Votante (con `voter_hash` y `Merkle Proof`), construye la transacción con el IDL, la firma usando la cuenta `Fee Payer` para pagar el gas y la envía al Nodo RPC.
  - *Analogía:* el **Relayer** es el mensajero que prepara y entrega la carta; el **Fee Payer** es la cuenta que paga la estampilla.
- **¿Por qué el Relayer no puede hacer trampa?** Porque **solo transporta y paga gas**; las validaciones ocurren on-chain en Solana (el `Merkle Proof` contra el `Merkle Root` firmado por el Consejo, el horario en `Clock` y la unicidad de la PDA `VoteReceipt`).
- **¿De quién es la cuenta? (Separación institucional en 2 niveles):**
  - **Nunca es la wallet personal de un miembro.**
  - **Nivel 1 — Tesorería Oficial (Multifirma $M$-de-$N$ del Consejo Electoral / Estado):** resguarda el presupuesto principal y aprueba por quórum transferir fondos.
  - **Nivel 2 — Cuenta operativa del `Fee Payer`:** cuenta institucional dedicada **exclusivamente a pagar el gas de los votos** durante la jornada (`FEE_PAYER_SECRET_KEY`, en producción dentro de un KMS/HSM). Se recarga con el presupuesto exacto de gas desde la Tesorería, ya que la Multifirma no puede firmar manualmente cada voto en tiempo real.
  - **Seguridad:** esta cuenta operativa **no** pertenece a `MultisigConfig`, **no** tiene permisos para crear elecciones, alterar el padrón ni tocar la `Upgrade Authority`, y mantiene un saldo acotado.

> **Respuesta corta para el jurado:**  
> *"El Relayer es el servicio de backend que recibe el voto del ciudadano, arma la transacción, la firma como Fee Payer para cubrir el gas y la envía al Nodo RPC. Nunca se usa la cuenta personal de un miembro: la tesorería oficial del Consejo bajo multifirma M-de-N fondea una cuenta operativa institucional dedicada exclusivamente al Fee Payer con el presupuesto de gas acotado y sin ningún privilegio administrativo sobre la elección ni el contrato."*

---

### 7. ¿Cuánto costaría una elección nacional real (ej. Venezuela, varios millones de votantes)?
Tomando como referencia un padrón nacional de ~21 millones de electores y una participación de **10 a 15 millones de votos** en **Solana Mainnet-Beta**:

1. **Gas / comisiones de transacción (~USD \$0.0005 – \$0.002 por voto):**
   - **10 millones de votos:** **USD \$5,000 – \$20,000**
   - **15 millones de votos:** **USD \$7,500 – \$30,000**
   - **20 millones de votos:** **USD \$10,000 – \$40,000**
   - *(Referencia comparativa: en Ethereum L1, a \$1–\$3 por transacción, 15 millones de votos costarían entre **USD \$15 millones y \$45 millones** solo en gas).*

2. **El detalle técnico clave en Solana — el *Rent* de las PDAs:**
   - Crear 1 PDA `VoteReceipt` individual por cada votante requiere un depósito de almacenamiento (*rent*) de ~0.0012 SOL (aprox. **USD \$0.15 – \$0.20** si 1 SOL ≈ \$150), lo que para 15 millones de votos equivaldría a **~USD \$2.2 a \$3 millones** en depósitos temporales.
   - **Dos claves fundamentales para responder:**
     1. **El *rent* es reembolsable:** al cerrar y archivar oficialmente la elección bajo multifirma, las cuentas pueden cerrarse y el Estado recupera casi todo el SOL depositado, mientras el historial de transacciones queda inmutable en el ledger.
     2. **Optimización a escala país:** en lugar de crear 15 millones de PDAs individuales, en Solana se utilizan **Bitmaps** (1 bit por votante: 20 millones de bits ocupan apenas **2.5 MB**, con un *rent* total cercano a **~17 SOL ≈ USD \$2,500**) o **State Compression / ZK Compression**.

3. **Infraestructura off-chain y auditoría (producción real):**
   - Nodos RPC dedicados de alta disponibilidad + servidores Backend/Relayer + PostgreSQL para soportar el tráfico de un día electoral: aprox. **USD \$5,000 – \$20,000** por evento.
   - Auditoría externa de seguridad del Smart Contract (inversión única previa a producción): aprox. **USD \$30,000 – \$100,000**.

- **Balance total:** con arquitectura optimizada (bitmaps o compresión de estado), la capa blockchain + nube para 15 millones de votos ronda entre **USD \$20,000 y \$60,000** por elección (más auditoría inicial), frente a las decenas o cientos de millones de dólares de una elección tradicional.

> **Respuesta corta para el jurado:**  
> *"Para una elección nacional de unos 15 millones de votos, el costo puro de comisiones en Solana rondaría entre USD \$7,500 y \$30,000. El mayor costo de usar una PDA individual por votante sería el depósito de rent (~0.0012 SOL por cuenta), que además es reembolsable al cerrar el proceso; y para producción a escala nacional se optimiza usando bitmaps o compresión de estado en Solana, manteniendo el costo total de la capa blockchain en unas pocas decenas de miles de dólares."*

---

## Parte 3: Banco de Preguntas Frecuentes del Jurado (Enfoque Daniel Haro)

### Preguntas asignadas / sugeridas para ti
1. **¿Cómo vota un ciudadano común si no tiene wallet ni criptomonedas?**
   - Solo los miembros del Consejo Electoral (3–5 personas) usan wallets (Phantom/Solflare). El ciudadano se autentica con su identificación en el sistema, y gracias a la separación nativa de **Fee Payer** en Solana, una cuenta institucional patrocinada paga los micro-centavos de gas de forma transparente a través del Relayer.
2. **Si el votante entra con su cédula a un servidor web, ¿por qué usar Solana y no una base de datos normal?**
   - En una base de datos tradicional un administrador puede insertar votantes falsos o alterar resultados sin dejar rastro. Con **Solana + Multifirma + Merkle Root**:
     - (a) Nadie cambia reglas ni el padrón sin $M$-de-$N$ firmas.
     - (b) El servidor no puede inventar votos porque fallaría la verificación del `Merkle Proof` on-chain.
     - (c) La PDA `VoteReceipt` bloquea el doble voto en la blockchain.
     - (d) El conteo es público e inmutable.
3. **¿Qué pasa con el secreto del voto (que nadie vea por quién votó alguien o resultados parciales)?**
   - Como base preliminar, separamos la identidad real mediante `voter_hash = SHA256(documento + salt_elección)` y manejamos auditoría transparente en tiempo real. Como extensión de privacidad en fases avanzadas, la arquitectura permite incorporar un esquema *Commit-Reveal* o cifrado por umbral (*Shamir Secret Sharing*) usando las mismas claves del Consejo Multifirma para descifrar votos solo tras el cierre de urnas.
4. **¿Qué pasa si un miembro del Consejo Electoral pierde su llave privada o renuncia?**
   - Para eso existe el umbral $M$-de-$N$ (ej. 2 de 3 o 3 de 5): la elección no se bloquea por la pérdida de 1 firmante, y los miembros restantes con quórum $M$ pueden aprobar una propuesta on-chain para rotar o reemplazar la llave comprometida.

### Respaldo rápido de las preguntas de Ronald (por si necesitas apoyarlo)
5. **¿La cédula del votante queda visible en la blockchain?**
   - No. Los datos personales permanecen en PostgreSQL off-chain. A Solana solo llega `voter_hash = SHA256(documento + salt_elección)`, que no revela la identidad real del ciudadano.
6. **¿Cuánto cuesta desplegar y probar el sistema?**
   - **\$0** en el proyecto académico: **Localnet** para desarrollo y **Solana Devnet** (faucet gratuito) junto a capas gratuitas de Vercel, Render/Railway y Supabase/Neon. En **Mainnet-Beta**, el gas es de ~USD \$0.0005–\$0.002 por voto.
