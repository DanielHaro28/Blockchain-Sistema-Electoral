import { Request, Response, Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { query } from "../db/pool";
import { MerkleTree } from "../merkle";
import { RelayerError, VoteRelayer } from "../relayer/solana";
import { VoterSessionPayload } from "./auth";

const relayVoteSchema = z.object({
  electionId: z.coerce.number().int().positive(),
  candidateId: z.coerce.number().int().min(0).max(255),
  sessionToken: z.string().min(10),
});

export function createVoteRouter(opts: {
  jwtSecret: string;
  relayer: VoteRelayer;
}): Router {
  const router = Router();

  router.post("/relay", async (req: Request, res: Response) => {
    const parsed = relayVoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: "ValidationError",
        message: "Parámetros de votación inválidos.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const { electionId, candidateId, sessionToken } = parsed.data;
    const ipAddress = req.ip || req.socket.remoteAddress || null;

    let session: VoterSessionPayload;
    try {
      session = jwt.verify(sessionToken, opts.jwtSecret) as VoterSessionPayload;
    } catch {
      res.status(401).json({
        code: "InvalidSessionToken",
        message: "La sesión de votación es inválida o ha expirado. Vuelve a autenticarte.",
      });
      return;
    }

    if (session.electionId !== electionId) {
      res.status(403).json({
        code: "SessionElectionMismatch",
        message: "La sesión no corresponde a la elección seleccionada.",
      });
      return;
    }

    try {
      const electionRes = await query<{ election_salt: string }>(
        "SELECT election_salt FROM elections_offchain WHERE id = $1",
        [electionId]
      );
      if (electionRes.rowCount === 0) {
        res.status(404).json({
          code: "ElectionNotFound",
          message: "La elección no existe en el padrón off-chain.",
        });
        return;
      }

      const { election_salt: electionSalt } = electionRes.rows[0];

      const eligibleRes = await query<{ document_id: string }>(
        `
        SELECT document_id
        FROM voters
        WHERE election_id = $1 AND is_eligible = TRUE
        ORDER BY document_id ASC
        `,
        [electionId]
      );

      const eligibleDocs = eligibleRes.rows.map((r) => r.document_id);
      if (!eligibleDocs.includes(session.documentId)) {
        res.status(403).json({
          code: "VoterNotEligible",
          message: "El ciudadano ya no figura como habilitado en el padrón.",
        });
        return;
      }

      const tree = MerkleTree.fromDocumentIds(eligibleDocs, electionSalt);
      const { voterHash, proof } = tree.getProofForDocumentId(
        session.documentId,
        electionSalt
      );

      // Strictly server-constructed `cast_vote` instruction signed by Fee Payer
      const result = await opts.relayer.castVote({
        electionId,
        candidateId,
        voterHash,
        merkleProof: proof,
      });

      try {
        await query(
          `
          INSERT INTO auth_audit_logs (election_id, document_id, event_type, success, detail, ip_address)
          VALUES ($1, $2, 'vote_relayed', TRUE, $3, $4)
          `,
          [electionId, session.documentId, `txHash=${result.txHash}`, ipAddress]
        );
      } catch {
        // Non-blocking audit write
      }

      res.status(200).json(result);
    } catch (err) {
      const relayerErr =
        err instanceof RelayerError
          ? err
          : new RelayerError(
              "InternalError",
              err instanceof Error ? err.message : String(err),
              500
            );

      try {
        await query(
          `
          INSERT INTO auth_audit_logs (election_id, document_id, event_type, success, detail, ip_address)
          VALUES ($1, $2, 'vote_relay_failed', FALSE, $3, $4)
          `,
          [
            electionId,
            session.documentId,
            `${relayerErr.code}: ${relayerErr.message}`,
            ipAddress,
          ]
        );
      } catch {
        // Non-blocking audit write
      }

      res.status(relayerErr.statusCode).json({
        code: relayerErr.code,
        message: relayerErr.message,
      });
    }
  });

  return router;
}
