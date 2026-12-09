import { Request, Response, Router } from "express";
import { query } from "../db/pool";
import { MerkleTree } from "../merkle";

export function createElectionsRouter(): Router {
  const router = Router();

  router.post("/:id/merkle-root", async (req: Request, res: Response) => {
    const electionId = Number(req.params.id);
    if (!Number.isInteger(electionId) || electionId <= 0) {
      res.status(400).json({
        code: "InvalidElectionId",
        message: "El ID de la elección debe ser un entero positivo.",
      });
      return;
    }

    try {
      const electionRes = await query<{ id: string; election_salt: string }>(
        "SELECT id, election_salt FROM elections_offchain WHERE id = $1",
        [electionId]
      );

      if (electionRes.rowCount === 0) {
        res.status(404).json({
          code: "ElectionNotFound",
          message: `No se encontró la elección #${electionId} en el padrón.`,
        });
        return;
      }

      const { election_salt: electionSalt } = electionRes.rows[0];

      const votersRes = await query<{ document_id: string }>(
        `
        SELECT document_id
        FROM voters
        WHERE election_id = $1 AND is_eligible = TRUE
        ORDER BY document_id ASC
        `,
        [electionId]
      );

      if (votersRes.rows.length === 0) {
        res.status(400).json({
          code: "EmptyVoterRegistry",
          message: "No hay ciudadanos habilitados registrados para esta elección.",
        });
        return;
      }

      const docIds = votersRes.rows.map((r) => r.document_id);
      const tree = MerkleTree.fromDocumentIds(docIds, electionSalt);
      const merkleRoot = tree.getRootHex();

      await query(
        `
        UPDATE elections_offchain
        SET merkle_root = $1,
            total_eligible_voters = $2,
            updated_at = NOW()
        WHERE id = $3
        `,
        [merkleRoot, docIds.length, electionId]
      );

      res.status(200).json({
        electionId,
        merkleRoot,
        totalVoters: docIds.length,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({
        code: "InternalError",
        message: `Error al calcular Merkle Root: ${msg}`,
      });
    }
  });

  return router;
}
