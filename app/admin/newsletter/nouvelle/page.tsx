import { EnTeteAdmin } from "@/components/admin/ui";
import { EditeurLettre } from "@/components/newsletter/EditeurLettre";
import { Saillant } from "@/components/ui";
import { quandEvenement } from "@/lib/billets";
import { getTousLesTags } from "@/lib/contacts-admin";
import { urlPublique } from "@/lib/courriel";
import { prisma } from "@/lib/db";
import { AUDIENCE_DEFAUT, destinataires } from "@/lib/newsletter";
import { chambreCourante } from "@/lib/chambre-courante";
import { partagePourEvenement } from "@/lib/evenements-publics";
import { docAnnonce } from "@/lib/lettre-blocs";
import { enHtmlEnrichi, lireBlocs } from "@/lib/texte-enrichi";
import { getParametres } from "@/lib/parametres";
import { tarifPartage } from "@/lib/partage-evenement";

export default async function NouvelleLettre({ searchParams }: { searchParams: Promise<{ evenement?: string; annonce?: string }> }) {
  const p = await searchParams;
  const idEvenement = p.evenement || p.annonce;
  const [etiquettes, e] = await Promise.all([
    getTousLesTags(),
    idEvenement
      ? prisma.event.findUnique({
          where: { id: idEvenement },
          include: { intervenants: { orderBy: { ordre: "asc" } }, billets: { select: { prix: true, public: true } } },
        })
      : null,
  ]);

  if (e && p.evenement) {
    const audience = { ...AUDIENCE_DEFAUT, evenement: e.id };
    return (
      <>
        <EnTeteAdmin surtitre="Newsletter" titre={<>Écrire aux <Saillant>inscrits</Saillant></>}>
          {e.titre} · {quandEvenement(e)}
        </EnTeteAdmin>
        <EditeurLettre
          lettre={{
            sujet: `Informations pratiques — ${e.titre}`,
            contenu: `Bonjour,\n\nQuelques informations avant « ${e.titre} », le ${quandEvenement(e)}, ${e.lieu}.\n\n…\n\nÀ bientôt,\nL’équipe de la Chambre`,
          }}
          audience={audience}
          etiquettes={etiquettes}
          nbDestinataires={(await destinataires(audience)).length}
          evenement={{ id: e.id, titre: e.titre }}
        />
      </>
    );
  }

  if (e && p.annonce) {
    const [{ reseaux, mentions }, partage] = await Promise.all([getParametres(), e.public ? partagePourEvenement(await chambreCourante(), e.id) : null]);
    const contenu = JSON.stringify(
      docAnnonce(
        {
          titre: e.titre,
          quand: quandEvenement(e),
          lieu: e.lieu,
          photo: e.photo,
          presentation: enHtmlEnrichi(lireBlocs(e.desc).slice(0, 2)),
          intervenants: e.intervenants.map((i) => `${i.nom}${i.fonction || i.entreprise ? `, ${[i.fonction, i.entreprise].filter(Boolean).join(" · ")}` : ""}`),
          tarif: tarifPartage(e.billets.filter((b) => b.public), e.billets.filter((b) => !b.public)),
          url: partage?.url ?? (await urlPublique(`/membre/evenements/${e.id}`)),
        },
        reseaux,
        mentions,
      ),
    );
    return (
      <>
        <EnTeteAdmin surtitre="Newsletter" titre={<>Annoncer <Saillant>l’événement</Saillant></>} />
        <EditeurLettre
          lettre={{ sujet: `À ne pas manquer : ${e.titre}`, contenu }}
          audience={AUDIENCE_DEFAUT}
          etiquettes={etiquettes}
          nbDestinataires={(await destinataires(AUDIENCE_DEFAUT)).length}
        />
      </>
    );
  }

  return (
    <>
      <EnTeteAdmin surtitre="Newsletter" titre={<>Nouvelle <Saillant>lettre</Saillant></>} />
      <EditeurLettre lettre={null} audience={AUDIENCE_DEFAUT} etiquettes={etiquettes} nbDestinataires={null} />
    </>
  );
}
