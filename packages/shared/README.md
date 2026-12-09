# `@electoral/shared`

Contratos compartidos entre el Smart Contract (`programs/electoral-system`), el Backend (`apps/api`) y el Frontend (`apps/web`).

## Especificación del Árbol de Merkle (`SHA-256`)

1. **Hoja (`voter_hash`, 32 bytes):**
   `SHA256(utf8(documentId + ":" + electionSalt))`
2. **Nodo interno (pares ordenados lexicográficamente):**
   `SHA256(min(a, b) || max(a, b))` comparando los dos `Buffer`/`[u8; 32]` byte a byte.
3. **Regla para niveles impares (`promote`):**
   Si un nivel tiene cantidad impar de nodos, el último nodo sin pareja se promueve sin cambios al siguiente nivel (para 1 votante, `merkleRoot === voterHash` y `merkleProof === []`).

## Verificación de Vectores

Desde la raíz del repositorio:

```bash
npm run verify:merkle-vectors
```

En Fase 1, tanto `cargo test` (`programs/electoral-system/src/merkle.rs`) como los tests de `apps/api` deben validar exactamente `packages/shared/merkle-vectors.json`.

## IDL de Anchor

Publicados en `packages/shared/idl/` tras el despliegue en **Solana Devnet**:

- `packages/shared/idl/electoral_system.json` (IDL)
- `packages/shared/idl/electoral_system.ts` (tipos TypeScript generados)
- **Program ID (Devnet):** `5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ`
- **IDL Metadata Account:** `3jEBzfaBqjrYY69m5quoBHyNikAfxpcZwM2YBj1Whjjk`
- **Explorer:** `https://explorer.solana.com/address/5PQEtmQjB2uEuejUcndbHiL1Zo1CmfTSyxRHNBxtePWJ?cluster=devnet`
