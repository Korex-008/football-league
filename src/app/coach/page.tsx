import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { CoachPortalClient } from "@/components/portals/CoachPortalClient";
import { getPortalForRoles } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Coach Portal",
  robots: { index: false, follow: false },
};

export default async function CoachPortalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/coach");
  if (!hasRole(user, ["coach"])) {
    redirect(getPortalForRoles(user.roles));
  }

  return (
    <PortalShell
      portalTitle="Coach Portal"
      portalBadge="Team Isolated"
      userFullName={user.fullName}
      userEmail={user.email}
      userRoles={user.roles}
    >
      <CoachPortalClient />
    </PortalShell>
  );
}
