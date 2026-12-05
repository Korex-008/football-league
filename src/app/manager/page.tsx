import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { ManagerPortalClient } from "@/components/portals/ManagerPortalClient";
import { getPortalForRoles } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Team Manager Portal",
  robots: { index: false, follow: false },
};

export default async function ManagerPortalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/manager");
  if (!hasRole(user, ["team_manager"])) {
    redirect(getPortalForRoles(user.roles));
  }

  return (
    <PortalShell
      portalTitle="Team Manager Portal"
      portalBadge="Team Isolated"
      userFullName={user.fullName}
      userEmail={user.email}
      userRoles={user.roles}
    >
      <ManagerPortalClient />
    </PortalShell>
  );
}
