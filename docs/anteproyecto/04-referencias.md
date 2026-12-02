# Trabajos Relacionados y Referencias — Grupo 2

**Proyecto:** Sistema de Votación Electoral sobre Solana con Gobernanza Multifirma  
**Cobertura de rúbrica:** Referencias finales a trabajos relacionados que sirvan de base al proyecto (**1 punto**)

---

## 1. Literatura Académica (Fundamento de Votación Electrónica y Blockchain)

1. **Yakovenko, A. (2018).** *Solana: A new architecture for a high performance blockchain v0.8.13.* Solana Whitepaper.
   - **Aporte al proyecto:** Fundamenta el consenso *Proof of History (PoH)* y el modelo de ejecución paralela de Solana, justificando técnicamente su capacidad para procesar altos volúmenes de votos con baja latencia y comisiones mínimas.

2. **Taş, R., & Tanrıöver, Ö. Ö. (2020).** *A Systematic Review of Challenges and Opportunities of Blockchain for E-Voting.* Symmetry, 12(8), 1328 (MDPI).
   - **Aporte al proyecto:** Proporciona el marco de requisitos y desafíos del voto electrónico en blockchain (integridad, verificabilidad, escalabilidad, costo de transacción, privacidad y confianza en la autoridad electoral), los cuales guían directamente nuestra arquitectura híbrida (off-chain + Solana + multifirmas).

3. **McCorry, P., Shahandashti, S. F., & Hao, F. (2017).** *A Smart Contract for Boardroom Voting with Maximum Voter Privacy.* In *Financial Cryptography and Data Security (FC 2017)*, Lecture Notes in Computer Science, vol. 10322, pp. 357–375. Springer.
   - **Aporte al proyecto:** Trabajo seminal que demuestra cómo implementar reglas electorales, fases del proceso y conteo verificable mediante contratos inteligentes, sirviendo de referencia base para el ciclo de estados de nuestra elección y para analizar las limitaciones de privacidad en redes públicas.

4. **Hsiao, J. H., Tso, R., Chen, C. M., & Wu, M. E. (2018).** *Decentralized E-Voting Systems Based on the Blockchain Technology.* In *Advances in Computer Science and Ubiquitous Computing (CSA 2017)*, Lecture Notes in Electrical Engineering, vol. 474, pp. 305–309. Springer.
   - **Aporte al proyecto:** Explora el uso de contratos inteligentes y criptografía para eliminar autoridades centrales únicas en procesos electorales, reforzando la motivación de incorporar gobernanza multifirma $M$-de-$N$.

5. **Merkle, R. C. (1988).** *A Digital Signature Based on a Conventional Encryption Function.* In *Advances in Cryptology — CRYPTO '87*, LNCS, vol. 293, pp. 369–378. Springer.
   - **Aporte al proyecto:** Fundamento de los **Árboles de Merkle**, aplicados en nuestro sistema para verificar la pertenencia al padrón electoral on-chain usando una raíz de 32 bytes sin almacenar datos personales en Solana.

---

## 2. Proyectos y Estándares Técnicos del Ecosistema Solana

6. **Squads Protocol (v4) — Squads Labs.** *Solana Multisig and Smart Account Infrastructure.* Documentación oficial: `https://docs.squads.so/`
   - **Aporte al proyecto:** Referencia de industria para cuentas multifirma $M$-de-$N$, propuestas on-chain, gestión de tesorería y control de la `Upgrade Authority` de programas en Solana. Sirve de base arquitectónica para nuestro módulo de gobernanza del Consejo Electoral.

7. **Solana Program Library (SPL) — SPL Governance (Realms).** *On-chain DAO and Voting Infrastructure for Solana.* Repositorio oficial: `https://github.com/solana-labs/solana-program-library`
   - **Aporte al proyecto:** Demuestra patrones probados en producción sobre Solana para crear propuestas, registrar votos únicos mediante PDAs y gestionar quórums y ventanas de tiempo con el `Clock` sysvar.

8. **Anchor Framework — Coral / Solana Foundation.** *Solana Sealevel Framework.* Documentación oficial: `https://www.anchor-lang.com/`
   - **Aporte al proyecto:** Base práctica para el diseño seguro de cuentas PDA, macros de validación de firmantes y generación de IDL para la integración entre el contrato inteligente, el frontend y el servicio *Fee Payer*.

9. **Solana Documentation — Account Model, PDAs y Transaction Fees (Fee Payer).** Documentación oficial: `https://solana.com/docs`
   - **Aporte al proyecto:** Referencia oficial para la separación entre firmante de instrucción y pagador de comisiones (*Fee Payer*), fundamento del mecanismo de votación sin gas (*gasless*) para ciudadanos sin billetera cripto.

---

## 3. Cómo presentar esta sección en 1 minuto (1 punto)
- **No leer las citas letra por letra.** Agruparlas visualmente en dos columnas en la última diapositiva:
  1. **Base académica (e-voting + blockchain):** Taş & Tanrıöver (2020), McCorry et al. (2017), Hsiao et al. (2018) y Yakovenko (2018).
  2. **Base tecnológica en Solana:** Squads Protocol v4 (multifirmas), SPL Governance/Realms (votación on-chain) y Anchor Framework.
- **Frase de cierre recomendada:** *"Nuestra solución combina los requisitos de integridad y auditoría estudiados en la literatura de e-voting con estándares probados del ecosistema Solana como el modelo de PDAs, transacciones patrocinadas (Fee Payer) y gobernanza multifirma inspirada en Squads v4."*
