import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { OfficialPortalClient } from "@/components/portals/OfficialPortalClient";
import { getPortalForRoles } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Match Official Portal",
  robots: { index: false, follow: false },
};

export default async function OfficialPortalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/official");
  if (!hasRole(user, ["match_official"])) {
    redirect(getPortalForRoles(user.roles));
  }

  return (
    <PortalShell
      portalTitle="Match Official Portal"
      portalBadge="Referee Desk"
      userFullName={user.fullName}
      userEmail={user.email}
      userRoles={user.roles}
    >
      <OfficialPortalClient />
    </PortalShell>
  );
}
