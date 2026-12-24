import "server-only";
import { randomUUID } from "node:crypto";
import { getDb, auditLogs } from "@campus/db";

export async function writeAudit(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string,
  detail: string,
) {
  await getDb().insert(auditLogs).values({
    id: randomUUID(),
    adminId,
    action,
    targetType,
    targetId,
    detail: detail.slice(0, 500),
  });
}