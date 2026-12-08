import { redirect } from "next/navigation";

export default async function VersLesFactures({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/gm/chambres/${(await params).id}#factures`);
}
