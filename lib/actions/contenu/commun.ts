import "server-only";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

export const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const revalideTout = () => revalidatePath("/", "layout");

export async function acteurEquipe(): Promise<string> {
  return (await getCurrentUser("admin")).nom;
}

export async function journal(
  action: string,
  entite: string,
  entiteId: string,
  detail: string,
) {
  await prisma.auditLog.create({
    data: { action, entite, entiteId, acteur: await acteurEquipe(), detail },
  });
}

export async function prochainRang(dossierId: string | null): Promise<number> {
  const { _max } = await prisma.resource.aggregate({
    where: { dossierId },
    _max: { ordre: true },
  });
  const dernier = _max.ordre ?? 0;
  return dernier > 0 ? dernier + 1 : 0;
}
