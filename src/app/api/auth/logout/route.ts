import { NextRequest } from "next/server";
import {
  clearSessionCookie,
  getClientIp,
  getCurrentUser,
  privateJson,
  revokeAllUserSessions,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
  verifyCsrfOrigin,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await getCurrentUser(req);
  const body = await req.json().catch(() => ({}));
  const allDevices = Boolean(body && typeof body === "object" && "allDevices" in body && body.allDevices);

  if (allDevices && user) {
    await revokeAllUserSessions(user.id);
  } else {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    await revokeSessionByToken(token);
  }

  if (user) {
    await logAudit({
      actor: user,
      action: allDevices ? "auth.logout_all" : "auth.logout",
      entityType: "user",
      entityId: user.id,
      summary: allDevices ? "Revoked all active sessions" : "Signed out",
      ipAddress: getClientIp(req),
    });
  }

  const res = privateJson({ ok: true });
  clearSessionCookie(res);
  return res;
}
