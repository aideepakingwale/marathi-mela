import "server-only";
import { db } from "./db";

export async function audit(actorId: string | null, action: string, entity: string, entityId?: string | null, detail?: unknown) {
  try {
    await db.auditLog.create({
      data: { actorId, action, entity, entityId: entityId ?? null, detail: detail === undefined ? null : JSON.stringify(detail) },
    });
  } catch (e) {
    console.error("audit log failed", e); // never block the user's action on logging
  }
}
