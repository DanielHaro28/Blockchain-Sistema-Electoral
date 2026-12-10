# Padrón de Votantes de Prueba — Demo Interactiva (Elección `#1`)

**Portal del Votante (sin wallet, 0 SOL):**  
`https://blockchain-sistema-electoral.vercel.app/vote`

**Tablero de Resultados en Vivo:**  
`https://blockchain-sistema-electoral.vercel.app/results`

**Código de verificación (OTP) para todos los usuarios de prueba:** `123456`

> **Cómo participar (30 segundos desde tu teléfono o PC):**
> 1. Entra a `https://blockchain-sistema-electoral.vercel.app/vote`.
> 2. Escoge una cédula disponible de la **Sección 1** (una por persona) e ingresa el OTP **`123456`**.
> 3. Elige tu candidato, confirma tu voto y escanea el **código QR** de tu recibo para auditar tu transacción en **Solana Explorer**.
> 4. Si intentas votar una segunda vez con la misma cédula, el sistema te bloqueará automáticamente (`AlreadyVoted`).

---

## 1. Cédulas Disponibles para Oyentes / Asistentes (21 votos habilitados)

| # | Cédula | OTP | Nombre ficticio en el padrón | Estado |
|---:|---|---|---|---|
| 1 | `0950000001` | `123456` | Valeria Isabel Mendoza Ortiz | Habilitado |
| 2 | `0950000002` | `123456` | Jorge Luis Zambrano Vera | Habilitado |
| 3 | `0950000003` | `123456` | Camila Andrea Salazar Peña | Habilitado |
| 4 | `0950000004` | `123456` | Mateo Sebastián Herrera Silva | Habilitado |
| 5 | `0950000005` | `123456` | Lucía Valentina Castro Mora | Habilitado |
| 6 | `0950000006` | `123456` | Esteban Gabriel Navarro Díaz | Habilitado |
| 7 | `0950000007` | `123456` | Paula Cristina Romero León | Habilitado |
| 8 | `0950000008` | `123456` | Sebastián David Vargas Flores | Habilitado |
| 9 | `0950000009` | `123456` | Daniela Alejandra Reyes Pardo | Habilitado |
| 10 | `0950000010` | `123456` | Andrés Felipe Aguilar Soto | Habilitado |
| 11 | `0950000011` | `123456` | Sofía Gabriela Espinoza Lara | Habilitado |
| 12 | `0950000012` | `123456` | Nicolás Eduardo Delgado Ruiz | Habilitado |
| 13 | `0950000013` | `123456` | Isabella Carolina Ponce Mejía | Habilitado |
| 14 | `0950000014` | `123456` | Fernando José Benítez Chávez | Habilitado |
| 15 | `0950000015` | `123456` | Gabriela Beatriz Córdova Arias | Habilitado |
| 16 | `0950000016` | `123456` | Ricardo Javier Molina Ibarra | Habilitado |
| 17 | `0950000017` | `123456` | Natalia Estefanía Guerrero Cruz | Habilitado |
| 18 | `0950000018` | `123456` | Martín Ignacio Serrano Bravo | Habilitado |
| 19 | `0950000019` | `123456` | Elena Patricia Carrillo Núñez | Habilitado |
| 20 | `0950000020` | `123456` | Adrián Mauricio Ortega Vaca | Habilitado |
| 21 | `0950000021` | `123456` | Carolina Michelle Tapia Ramos | Habilitado |

---

## 2. Cédulas Reservadas para la Demo Principal del Jurado (4 votos habilitados)

| # | Cédula | OTP | Nombre ficticio en el padrón | Uso sugerido |
|---:|---|---|---|---|
| 1 | `0912345678` | `123456` | Ana Sofía Morales Vega | Voto en vivo + prueba de doble voto (`AlreadyVoted`) |
| 2 | `0923456789` | `123456` | Carlos Andrés Paredes Luna | Segundo voto de respaldo en vivo |
| 3 | `0934567890` | `123456` | María Fernanda Cedeño Cruz | Voto de prueba del jurado |
| 4 | `0945678901` | `123456` | Diego Alejandro Torres Ríos | Voto de prueba del jurado |

---

## 3. Cédulas NO Habilitadas (5 usuarios para probar rechazo `VoterNotEligible`)

| # | Cédula | OTP | Nombre ficticio | Resultado esperado |
|---:|---|---|---|---|
| 1 | `0990000001` | `123456` | Roberto Carlos Fuentes Mora | Rechazado (`VoterNotEligible`) |
| 2 | `0990000002` | `123456` | Verónica Lucía Campos Vega | Rechazado (`VoterNotEligible`) |
| 3 | `0990000003` | `123456` | Héctor Manuel Roldán Pino | Rechazado (`VoterNotEligible`) |
| 4 | `0990000004` | `123456` | Patricia Elena Vásquez Solís | Rechazado (`VoterNotEligible`) |
| 5 | `0990000005` | `123456` | Óscar René Quintero Salas | Rechazado (`VoterNotEligible`) |
