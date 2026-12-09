import "server-only";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session";

export const texte = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const revalideTout = () => revalidatePath("/", "layout");

export async function acteurEquipe(): Promise<string> {
  return (await getCurrentUser("admin")).nom;
}

export const pageEvenement = (id: string) => `/admin/evenements/${id}`;
