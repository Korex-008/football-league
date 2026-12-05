import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { AdminPortalClient } from "@/components/portals/AdminPortalClient";
import { getPortalForRoles } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Super Admin Portal",
  robots: { index: false, follow: false },
};

export default async function AdminPortalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/admin");
  if (!hasRole(user, ["super_admin", "competition_admin"])) {
    redirect(getPortalForRoles(user.roles));
  }

  return (
    <PortalShell
      portalTitle="Super Admin Dashboard"
      portalBadge={user.roles.includes("super_admin") ? "Super Admin" : "Competition Admin"}
      userFullName={user.fullName}
      userEmail={user.email}
      userRoles={user.roles}
    >
      <AdminPortalClient />
    </PortalShell>
  );
}
