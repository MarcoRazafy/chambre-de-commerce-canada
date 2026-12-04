import { ProtectionDocument } from "@/components/ProtectionDocument";
import { LogoRogne } from "@/components/LogoRogne";
import type { CadreLogo } from "@/lib/cadre-logo";
import { COORDONNEES } from "@/lib/coordonnees";
import { fmtDate } from "@/lib/format";
import { libelleFormule } from "@/lib/membership";
import { affichageSite } from "@/lib/liens";
import type { Member } from "@/lib/types";

const TITRE_CHARTE =
  "font-[family-name:var(--font-texte)]! font-bold! tracking-[-0.015em]";

export function CertificatAdhesion({
  membre: m,
  fin,
  site = COORDONNEES.site,
  logo,
  chambre,
  cadreLogo,
}: {
  membre: Pick<Member, "nom" | "formule">;
  fin?: string | null;
  site?: string;
  logo: string;
  chambre: string;
  cadreLogo: CadreLogo | null;
}) {
  return (
    <ProtectionDocument className="mx-auto w-full max-w-[1000px] print:max-w-none">
      <div className="@container aspect-[297/210] w-full print:h-[210mm] print:w-[297mm]">
        <div className="certificat flex h-full w-full bg-[image:var(--couverture,linear-gradient(100deg,#ad0707_0%,#7a4a1f_52%,#007140_100%))] p-[1.1cqw] print:bg-none print:p-0">
          <div className="marque flex h-full w-full bg-white p-[1.2cqw]">
            <div className="flex h-full w-full flex-col items-center border border-[#0f1d2c]/20 px-[5cqw] py-[2.6cqw] text-center text-[#0f1d2c]">
              <LogoRogne src={logo} alt={chambre} cadre={cadreLogo} hauteur="7cqw" aspectMax={4.5} draggable={false} />

              <h1
                className={`${TITRE_CHARTE} m-0 mt-[1.9cqw] text-[5.4cqw] leading-none text-accent`}
              >
                Certificat d’adhésion
              </h1>

              <p className="m-0 mt-[2.1cqw] max-w-[68cqw] text-[1.7cqw] leading-relaxed text-[#243447]">
                {`${chambre} atteste que`}
              </p>

              <div className="mt-[1.7cqw] w-[64cqw] max-w-full">
                <div
                  className={`${TITRE_CHARTE} text-[3.8cqw] leading-tight break-words`}
                >
                  {m.nom}
                </div>
                <span
                  aria-hidden
                  className="mt-[0.9cqw] block h-[0.25cqw] w-full rounded-full bg-[image:var(--marque-degrade)]"
                />
              </div>

              <p className="m-0 mt-[2.1cqw] max-w-[68cqw] text-[1.7cqw] leading-relaxed text-[#243447]">
                est membre de la Chambre
                {m.formule ? (
                  <>
                    {" "}
                    au titre de la catégorie{" "}
                    <b className="font-semibold text-[#0f1d2c]">
                      {libelleFormule(m.formule)}
                    </b>
                  </>
                ) : null}
                , et bénéficie à ce titre de l’ensemble des avantages réservés
                aux membres.
              </p>

              <div className="mt-auto grid w-full grid-cols-3 items-end gap-[2cqw]">
                <div className="text-left">
                  {fin ? (
                    <>
                      <div className="text-[1.05cqw] font-semibold uppercase tracking-[0.16em] text-[#4a5a6b]">
                        Valable jusqu’au
                      </div>
                      <div
                        className={`${TITRE_CHARTE} mt-[0.5cqw] text-[2.1cqw] leading-none text-accent`}
                      >
                        {fmtDate(fin)}
                      </div>
                    </>
                  ) : null}
                </div>

                <SceauMembre chambre={chambre} className="mx-auto w-[9.5cqw]" />

                <div aria-hidden />
              </div>

              <div className="mt-[1.5cqw] text-[1.15cqw] text-[#4a5a6b]">
                Le présent certificat est délivré pour servir et valoir ce que
                de droit. · {affichageSite(site)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectionDocument>
  );
}

function SceauMembre({ chambre, className }: { chambre: string; className?: string }) {
  const rayon = 39;
  const tour = 2 * Math.PI * rayon;

  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Sceau : membre officiel de ${chambre}`}
      className={`h-auto ${className ?? ""}`}
    >
      <defs>
        <path
          id="sceau-anneau"
          fill="none"
          d={`M 50 ${50 - rayon} A ${rayon} ${rayon} 0 1 1 49.99 ${50 - rayon}`}
        />
        <linearGradient id="sceau-degrade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--marque-rouge)" }} />
          <stop offset="1" style={{ stopColor: "var(--deco-vert, #007140)" }} />
        </linearGradient>
      </defs>

      <circle cx="50" cy="50" r="49" fill="url(#sceau-degrade)" />
      <circle
        cx="50"
        cy="50"
        r="33"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeDasharray="2 2.6"
        opacity="0.85"
      />
      <circle cx="50" cy="50" r="29.5" style={{ fill: "var(--deco-fonce, #007140)" }} />

      <text
        fill="#ffffff"
        fontSize="7"
        fontWeight="700"
        letterSpacing="0.04em"
        fontFamily="var(--font-texte)"
      >
        <textPath
          href="#sceau-anneau"
          startOffset="0"
          textLength={tour}
          lengthAdjust="spacing"
        >
          MEMBRE OFFICIEL · {chambre.length <= 26 ? chambre.toUpperCase() : "MEMBRE OFFICIEL"} ·
        </textPath>
      </text>

      <path
        d="M37 50.5 L46 59.5 L64 39.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
