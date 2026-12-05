import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { NewsroomPortalClient } from "@/components/portals/NewsroomPortalClient";
import { getPortalForRoles } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "PRO / Newsroom Portal",
  robots: { index: false, follow: false },
};

export default async function NewsroomPortalPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/newsroom");
  if (!hasRole(user, ["news_editor", "super_admin", "competition_admin"])) {
    redirect(getPortalForRoles(user.roles));
  }

  return (
    <PortalShell
      portalTitle="PRO / Newsroom Portal"
      portalBadge="Editorial"
      userFullName={user.fullName}
      userEmail={user.email}
      userRoles={user.roles}
    >
      <NewsroomPortalClient />
    </PortalShell>
  );
}
