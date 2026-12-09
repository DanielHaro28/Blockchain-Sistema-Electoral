import { MerkleTree, normalizeDocumentId } from "../merkle";
import { runMigrations } from "./migrate";
import { closePool, getPool } from "./pool";

interface SeedVoter {
  documentId: string;
  fullName: string;
  isEligible: boolean;
  otpCode: string;
}

export const DEMO_ELECTION = {
  id: 1,
  title: "Elección Consejo Electoral Universitario 2026",
  electionSalt: "demo-election-2026-salt",
  status: "draft" as const,
};

/**
 * 30 fictional citizens for development and demo:
 * - 25 eligible (including the 4 document IDs from packages/shared/merkle-vectors.json)
 * - 5 ineligible (for testing negative access-control flows)
 */
export const SEED_VOTERS: SeedVoter[] = [
  // Eligible voters (25)
  { documentId: "0912345678", fullName: "Ana Sofía Morales Vega", isEligible: true, otpCode: "123456" },
  { documentId: "0923456789", fullName: "Carlos Andrés Paredes Luna", isEligible: true, otpCode: "123456" },
  { documentId: "0934567890", fullName: "María Fernanda Cedeño Cruz", isEligible: true, otpCode: "123456" },
  { documentId: "0945678901", fullName: "Diego Alejandro Torres Ríos", isEligible: true, otpCode: "123456" },
  { documentId: "0950000001", fullName: "Valeria Isabel Mendoza Ortiz", isEligible: true, otpCode: "123456" },
  { documentId: "0950000002", fullName: "Jorge Luis Zambrano Vera", isEligible: true, otpCode: "123456" },
  { documentId: "0950000003", fullName: "Camila Andrea Salazar Peña", isEligible: true, otpCode: "123456" },
  { documentId: "0950000004", fullName: "Mateo Sebastián Herrera Silva", isEligible: true, otpCode: "123456" },
  { documentId: "0950000005", fullName: "Lucía Valentina Castro Mora", isEligible: true, otpCode: "123456" },
  { documentId: "0950000006", fullName: "Esteban Gabriel Navarro Díaz", isEligible: true, otpCode: "123456" },
  { documentId: "0950000007", fullName: "Paula Cristina Romero León", isEligible: true, otpCode: "123456" },
  { documentId: "0950000008", fullName: "Sebastián David Vargas Flores", isEligible: true, otpCode: "123456" },
  { documentId: "0950000009", fullName: "Daniela Alejandra Reyes Pardo", isEligible: true, otpCode: "123456" },
  { documentId: "0950000010", fullName: "Andrés Felipe Aguilar Soto", isEligible: true, otpCode: "123456" },
  { documentId: "0950000011", fullName: "Sofía Gabriela Espinoza Lara", isEligible: true, otpCode: "123456" },
  { documentId: "0950000012", fullName: "Nicolás Eduardo Delgado Ruiz", isEligible: true, otpCode: "123456" },
  { documentId: "0950000013", fullName: "Isabella Carolina Ponce Mejía", isEligible: true, otpCode: "123456" },
  { documentId: "0950000014", fullName: "Fernando José Benítez Chávez", isEligible: true, otpCode: "123456" },
  { documentId: "0950000015", fullName: "Gabriela Beatriz Córdova Arias", isEligible: true, otpCode: "123456" },
  { documentId: "0950000016", fullName: "Ricardo Javier Molina Ibarra", isEligible: true, otpCode: "123456" },
  { documentId: "0950000017", fullName: "Natalia Estefanía Guerrero Cruz", isEligible: true, otpCode: "123456" },
  { documentId: "0950000018", fullName: "Martín Ignacio Serrano Bravo", isEligible: true, otpCode: "123456" },
  { documentId: "0950000019", fullName: "Elena Patricia Carrillo Núñez", isEligible: true, otpCode: "123456" },
  { documentId: "0950000020", fullName: "Adrián Mauricio Ortega Vaca", isEligible: true, otpCode: "123456" },
  { documentId: "0950000021", fullName: "Carolina Michelle Tapia Ramos", isEligible: true, otpCode: "123456" },

  // Ineligible voters (5) - for negative test cases
  { documentId: "0990000001", fullName: "Roberto Carlos Fuentes Mora", isEligible: false, otpCode: "123456" },
  { documentId: "0990000002", fullName: "Verónica Lucía Campos Vega", isEligible: false, otpCode: "123456" },
  { documentId: "0990000003", fullName: "Héctor Manuel Roldán Pino", isEligible: false, otpCode: "123456" },
  { documentId: "0990000004", fullName: "Patricia Elena Vásquez Solís", isEligible: false, otpCode: "123456" },
  { documentId: "0990000005", fullName: "Óscar René Quintero Salas", isEligible: false, otpCode: "123456" },
];

export async function seedDatabase(): Promise<{
  electionId: number;
  totalSeeded: number;
  eligibleCount: number;
  ineligibleCount: number;
  merkleRoot: string;
}> {
  await runMigrations();

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `
      INSERT INTO elections_offchain (id, title, election_salt, status)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (id) DO UPDATE
        SET title = EXCLUDED.title,
            election_salt = EXCLUDED.election_salt,
            updated_at = NOW()
      `,
      [
        DEMO_ELECTION.id,
        DEMO_ELECTION.title,
        DEMO_ELECTION.electionSalt,
        DEMO_ELECTION.status,
      ]
    );

    for (const voter of SEED_VOTERS) {
      const normalizedDoc = normalizeDocumentId(voter.documentId);
      await client.query(
        `
        INSERT INTO voters (election_id, document_id, full_name, is_eligible, otp_code)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (election_id, document_id) DO UPDATE
          SET full_name = EXCLUDED.full_name,
              is_eligible = EXCLUDED.is_eligible,
              otp_code = EXCLUDED.otp_code
        `,
        [
          DEMO_ELECTION.id,
          normalizedDoc,
          voter.fullName,
          voter.isEligible,
          voter.otpCode,
        ]
      );
    }

    const eligibleRows = await client.query<{ document_id: string }>(
      `
      SELECT document_id
      FROM voters
      WHERE election_id = $1 AND is_eligible = TRUE
      ORDER BY document_id ASC
      `,
      [DEMO_ELECTION.id]
    );

    const eligibleDocIds = eligibleRows.rows.map((row) => row.document_id);
    const tree = MerkleTree.fromDocumentIds(
      eligibleDocIds,
      DEMO_ELECTION.electionSalt
    );
    const merkleRoot = tree.getRootHex();

    await client.query(
      `
      UPDATE elections_offchain
      SET merkle_root = $1,
          total_eligible_voters = $2,
          updated_at = NOW()
      WHERE id = $3
      `,
      [merkleRoot, eligibleDocIds.length, DEMO_ELECTION.id]
    );

    await client.query("COMMIT");

    const eligibleCount = eligibleDocIds.length;
    const ineligibleCount = SEED_VOTERS.length - eligibleCount;

    return {
      electionId: DEMO_ELECTION.id,
      totalSeeded: SEED_VOTERS.length,
      eligibleCount,
      ineligibleCount,
      merkleRoot,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedDatabase()
    .then((summary) => {
      console.log(
        `Seeded election #${summary.electionId}: ${summary.totalSeeded} citizens ` +
          `(${summary.eligibleCount} eligible, ${summary.ineligibleCount} ineligible).`
      );
      console.log(`Computed Merkle Root: ${summary.merkleRoot}`);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
