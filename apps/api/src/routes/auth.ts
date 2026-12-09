import { Request, Response, Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { query } from "../db/pool";
import { normalizeDocumentId } from "../merkle";

const verifySchema = z.object({
  electionId: z.coerce.number().int().positive(),
  documentId: z.string().min(4).max(32),
  otp: z.string().min(4).max(16),
});

export interface VoterSessionPayload {
  electionId: number;
  documentId: string;
  voterId: number;
}

export function maskFullName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return "***";
  return parts
    .map((part, idx) => {
      if (idx === 0) return part;
      if (part.length <= 1) return "*";
      return `${part[0]}***`;
    })
    .join(" ");
}

async function logAuthAudit(params: {
  electionId: number | null;
  documentId: string;
  eventType: string;
  success: boolean;
  detail: string;
  ipAddress?: string;
}): Promise<void> {
  try {
    await query(
      `
      INSERT INTO auth_audit_logs (election_id, document_id, event_type, success, detail, ip_address)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        params.electionId,
        params.documentId,
        params.eventType,
        params.success,
        params.detail,
        params.ipAddress || null,
      ]
    );
  } catch {
    // Non-blocking audit log error
  }
}

export function createAuthRouter(jwtSecret: string): Router {
  const router = Router();

  router.post("/verify", async (req: Request, res: Response) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        eligible: false,
        code: "ValidationError",
        message: "Datos de verificación inválidos.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const { electionId, otp } = parsed.data;
    const documentId = normalizeDocumentId(parsed.data.documentId);
    const ipAddress = req.ip || req.socket.remoteAddress || undefined;

    try {
      const electionRes = await query<{ id: string }>(
        "SELECT id FROM elections_offchain WHERE id = $1",
        [electionId]
      );
      if (electionRes.rowCount === 0) {
        await logAuthAudit({
          electionId: null,
          documentId,
          eventType: "auth_failed_election_not_found",
          success: false,
          detail: `Election ${electionId} not found`,
          ipAddress,
        });
        res.status(404).json({
          eligible: false,
          code: "ElectionNotFound",
          message: "La elección especificada no existe en el padrón.",
        });
        return;
      }

      const voterRes = await query<{
        id: number;
        full_name: string;
        is_eligible: boolean;
        otp_code: string;
      }>(
        `
        SELECT id, full_name, is_eligible, otp_code
        FROM voters
        WHERE election_id = $1 AND document_id = $2
        `,
        [electionId, documentId]
      );

      if (voterRes.rowCount === 0) {
        await logAuthAudit({
          electionId,
          documentId,
          eventType: "auth_failed_not_found",
          success: false,
          detail: "Document ID not present in electoral registry",
          ipAddress,
        });
        res.status(403).json({
          eligible: false,
          code: "VoterNotEligible",
          message: "La cédula ingresada no se encuentra en el padrón oficial.",
        });
        return;
      }

      const voter = voterRes.rows[0];

      if (!voter.is_eligible) {
        await logAuthAudit({
          electionId,
          documentId,
          eventType: "auth_failed_not_eligible",
          success: false,
          detail: "Citizen is marked as ineligible",
          ipAddress,
        });
        res.status(403).json({
          eligible: false,
          code: "VoterNotEligible",
          message: "El ciudadano no está habilitado para votar en esta elección.",
        });
        return;
      }

      if (voter.otp_code !== otp.trim()) {
        await logAuthAudit({
          electionId,
          documentId,
          eventType: "auth_failed_invalid_otp",
          success: false,
          detail: "Invalid OTP provided",
          ipAddress,
        });
        res.status(401).json({
          eligible: false,
          code: "InvalidOtp",
          message: "El código OTP ingresado es incorrecto.",
        });
        return;
      }

      const payload: VoterSessionPayload = {
        electionId,
        documentId,
        voterId: Number(voter.id),
      };

      const sessionToken = jwt.sign(payload, jwtSecret, { expiresIn: "15m" });

      await logAuthAudit({
        electionId,
        documentId,
        eventType: "auth_success",
        success: true,
        detail: "OTP verified and voting session issued",
        ipAddress,
      });

      res.status(200).json({
        sessionToken,
        eligible: true,
        maskedName: maskFullName(voter.full_name),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(500).json({
        eligible: false,
        code: "InternalError",
        message: `Error interno al verificar identidad: ${msg}`,
      });
    }
  });

  return router;
}
