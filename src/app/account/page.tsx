import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { PortalShell } from "@/components/layout/PortalShell";
import { AccountClient } from "@/components/auth/AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login?next=/account");

  return (
    <PortalShell
      portalTitle="Account & Security"
      portalBadge={user.roles[0]?.replace("_", " ") ?? "user"}
      userFullName={user.fullName}
      userEmail={user.email}
      userRoles={user.roles}
    >
      <AccountClient user={user} />
    </PortalShell>
  );
}
