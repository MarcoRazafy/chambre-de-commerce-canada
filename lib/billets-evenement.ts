import { fmtMoney } from "@/lib/format";

export type Billet = { id: string; nom: string; prix: number; places: number | null; restantes: number | null };
export type BilletSaisi = { id: string | null; nom: string; prix: number; places: number | null; ordre: number };

export const BILLETS_MAX = 10;
export const PRIX_BILLET_MAX = 1_000_000;

export const prixBillet = (prix: number) => (prix > 0 ? fmtMoney(prix) : "Gratuit");

export function lireBilletsSaisis(formData: FormData, liste: "membres" | "public"): BilletSaisi[] | string {
  const ids = formData.getAll(`billetId-${liste}`).map((v) => String(v).trim());
  const noms = formData.getAll(`billetNom-${liste}`).map((v) => String(v).replace(/\s+/g, " ").trim().slice(0, 60));
  const prix = formData.getAll(`billetPrix-${liste}`).map((v) => String(v).trim());
  const places = formData.getAll(`billetPlaces-${liste}`).map((v) => String(v).trim());
  const qui = liste === "membres" ? "des membres" : "du public";
  const billets: BilletSaisi[] = [];
  for (let i = 0; i < noms.length; i++) {
    const nom = noms[i];
    if (!nom) return `Donnez un nom à chaque billet ${qui} (ex. Standard, VIP).`;
    const montant = prix[i] === "" || prix[i] === undefined ? 0 : Number(prix[i]);
    if (!Number.isInteger(montant) || montant < 0 || montant > PRIX_BILLET_MAX) return `Le prix du billet « ${nom} » doit être un nombre entier de dollars (0 si c’est gratuit).`;
    const brut = places[i] ?? "";
    const limite = brut === "" ? null : Number(brut);
    if (limite !== null && (!Number.isInteger(limite) || limite < 1)) return `Le nombre de places du billet « ${nom} » doit être un nombre entier, ou rester vide.`;
    billets.push({ id: ids[i] || null, nom, prix: montant, places: limite, ordre: billets.length });
  }
  if (!billets.length) return `Ajoutez au moins un billet ${qui}.`;
  if (billets.length > BILLETS_MAX) return `${BILLETS_MAX} billets au plus ${qui}.`;
  if (new Set(billets.map((b) => b.nom.toLowerCase())).size !== billets.length) return `Deux billets ${qui} portent le même nom.`;
  return billets;
}

export function placesRestantes(b: { places: number | null }, pris: number): number | null {
  return b.places === null ? null : Math.max(0, b.places - pris);
}

export const prixLePlusBas = (billets: { prix: number }[]) => (billets.length ? Math.min(...billets.map((b) => b.prix)) : 0);
