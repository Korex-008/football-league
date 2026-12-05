import { db } from "@/db";
import { auditLogs, notifications } from "@/db/schema";
import type { AuthUser } from "./auth";

export async function logAudit(params: {
  actor?: AuthUser | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: params.actor?.id ?? null,
      actorEmail: params.actor?.email ?? params.actorEmail ?? null,
      actorRole: params.actor?.roles.join(",") ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId != null ? String(params.entityId) : null,
      summary: params.summary,
      metadataJson: params.metadata ?? null,
      ipAddress: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error("[audit] Failed to persist audit log:", err);
  }
}

export async function createNotification(params: {
  userId?: number | null;
  targetRole?: string | null;
  targetTeamId?: number | null;
  type: string;
  title: string;
  body: string;
  linkUrl?: string | null;
}): Promise<void> {
  try {
    await db.insert(notifications).values({
      userId: params.userId ?? null,
      targetRole: params.targetRole ?? null,
      targetTeamId: params.targetTeamId ?? null,
      type: params.type,
      title: params.title,
      body: params.body,
      linkUrl: params.linkUrl ?? null,
    });
  } catch (err) {
    console.error("[notifications] Failed to create notification:", err);
  }
}
