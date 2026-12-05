import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { DEFAULT_BRANDING, type BrandingSettings } from "./constants";

export async function getBrandingSettings(): Promise<BrandingSettings> {
  try {
    const [row] = await db
      .select({ valueJson: systemSettings.valueJson })
      .from(systemSettings)
      .where(eq(systemSettings.key, "branding"))
      .limit(1);

    if (!row || typeof row.valueJson !== "object" || row.valueJson === null) {
      return { ...DEFAULT_BRANDING };
    }

    return {
      ...DEFAULT_BRANDING,
      ...(row.valueJson as Partial<BrandingSettings>),
    };
  } catch {
    return { ...DEFAULT_BRANDING };
  }
}

export async function updateBrandingSettings(
  patch: Partial<BrandingSettings>,
  updatedById?: number
): Promise<BrandingSettings> {
  const current = await getBrandingSettings();
  const merged: BrandingSettings = {
    ...current,
    ...patch,
  };

  await db
    .insert(systemSettings)
    .values({
      key: "branding",
      valueJson: merged,
      description: "Configurable competition, school, department, and operational settings",
      isPublic: true,
      updatedById: updatedById ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        valueJson: merged,
        updatedById: updatedById ?? null,
        updatedAt: new Date(),
      },
    });

  return merged;
}
