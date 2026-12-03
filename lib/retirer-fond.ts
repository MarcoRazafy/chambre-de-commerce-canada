import sharp from "sharp";

const TOLERANCE = 40;
const PAS = 10;
const PLAFOND = 110;
const TOLERANCE_TROU = 28;
const FONDU = 90;

type Couleur = [number, number, number];

export class FondIntrouvable extends Error {}

const ecart = (d: Buffer, i: number, c: Couleur) =>
  Math.sqrt((d[i] - c[0]) ** 2 + (d[i + 1] - c[1]) ** 2 + (d[i + 2] - c[2]) ** 2);

const ecartPixels = (d: Buffer, i: number, j: number) =>
  Math.sqrt((d[i] - d[j]) ** 2 + (d[i + 1] - d[j + 1]) ** 2 + (d[i + 2] - d[j + 2]) ** 2);

function couleurDuBord(d: Buffer, l: number, h: number): Couleur | null {
  const comptes = new Map<string, { n: number; somme: Couleur }>();
  let opaques = 0;
  let total = 0;
  const lire = (x: number, y: number) => {
    const i = (y * l + x) * 4;
    total++;
    if (d[i + 3] < 200) return;
    opaques++;
    const cle = `${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`;
    const c = comptes.get(cle) ?? { n: 0, somme: [0, 0, 0] };
    c.n++;
    c.somme[0] += d[i];
    c.somme[1] += d[i + 1];
    c.somme[2] += d[i + 2];
    comptes.set(cle, c);
  };
  for (let x = 0; x < l; x++) {
    lire(x, 0);
    lire(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    lire(0, y);
    lire(l - 1, y);
  }
  if (opaques < total * 0.5) return null;
  const top = [...comptes.values()].sort((a, b) => b.n - a.n)[0];
  if (!top || top.n < opaques * 0.3) return null;
  return [top.somme[0] / top.n, top.somme[1] / top.n, top.somme[2] / top.n];
}

function voisins(p: number, l: number, h: number): number[] {
  const x = p % l;
  const y = (p - x) / l;
  const v: number[] = [];
  if (x > 0) v.push(p - 1);
  if (x < l - 1) v.push(p + 1);
  if (y > 0) v.push(p - l);
  if (y < h - 1) v.push(p + l);
  return v;
}

function ressembleAUnTrou(trou: number[], versDehors: Int32Array, l: number, h: number): boolean {
  const dedans = new Set(trou);
  const profondeur = new Map<number, number>();
  const file: number[] = [];
  let jusquAuDehors = Infinity;
  for (const p of trou) {
    for (const q of voisins(p, l, h)) {
      if (dedans.has(q)) continue;
      if (!profondeur.has(p)) {
        profondeur.set(p, 0);
        file.push(p);
      }
      if (versDehors[q] >= 0) jusquAuDehors = Math.min(jusquAuDehors, versDehors[q]);
    }
  }
  let epaisseur = 0;
  for (let k = 0; k < file.length; k++) {
    const d = profondeur.get(file[k])!;
    epaisseur = Math.max(epaisseur, d);
    for (const q of voisins(file[k], l, h)) {
      if (!dedans.has(q) || profondeur.has(q)) continue;
      profondeur.set(q, d + 1);
      file.push(q);
    }
  }
  return jusquAuDehors <= 1.2 * (2 * epaisseur + 1) + 2;
}

export async function retirerFond(source: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(source).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const l = info.width;
  const h = info.height;
  const n = l * h;
  const fond = couleurDuBord(data, l, h);
  if (!fond) throw new FondIntrouvable("Ce logo n’a pas de fond uni à retirer : il est peut-être déjà transparent.");

  const efface = new Uint8Array(n);
  const pile: number[] = [];
  const accepter = (q: number, depuis: number | null) => {
    if (efface[q]) return;
    const i = q * 4;
    const distanceFond = ecart(data, i, fond);
    const fondProche = data[i + 3] === 0 || distanceFond <= TOLERANCE;
    const suiteDuFond = depuis !== null && distanceFond <= PLAFOND && ecartPixels(data, i, depuis * 4) <= PAS;
    if (fondProche || suiteDuFond) {
      efface[q] = 1;
      pile.push(q);
    }
  };
  for (let x = 0; x < l; x++) {
    accepter(x, null);
    accepter((h - 1) * l + x, null);
  }
  for (let y = 0; y < h; y++) {
    accepter(y * l, null);
    accepter(y * l + l - 1, null);
  }
  while (pile.length) {
    const p = pile.pop()!;
    for (const q of voisins(p, l, h)) accepter(q, p);
  }

  const versDehors = new Int32Array(n).fill(-1);
  const file: number[] = [];
  for (let p = 0; p < n; p++) if (efface[p]) {
    versDehors[p] = 0;
    file.push(p);
  }
  for (let k = 0; k < file.length; k++) {
    for (const q of voisins(file[k], l, h)) {
      if (versDehors[q] !== -1) continue;
      versDehors[q] = versDehors[file[k]] + 1;
      file.push(q);
    }
  }

  const vu = new Uint8Array(n);
  const trous: number[][] = [];
  for (let depart = 0; depart < n; depart++) {
    if (efface[depart] || vu[depart] || ecart(data, depart * 4, fond) > TOLERANCE_TROU) continue;
    const trou: number[] = [depart];
    vu[depart] = 1;
    let bordDoux = 0;
    let bordTotal = 0;
    for (let k = 0; k < trou.length; k++) {
      for (const q of voisins(trou[k], l, h)) {
        if (vu[q] || efface[q]) continue;
        const d = ecart(data, q * 4, fond);
        if (d <= TOLERANCE_TROU) {
          vu[q] = 1;
          trou.push(q);
        } else {
          bordTotal++;
          const p = trou[k];
          const r = 2 * q - p;
          const memeLigne = Math.abs(q - p) !== 1 || Math.floor(r / l) === Math.floor(q / l);
          if (d <= PLAFOND && memeLigne && r >= 0 && r < n) {
            const suite = ecart(data, r * 4, fond);
            if (suite > TOLERANCE_TROU && suite <= PLAFOND) bordDoux++;
          }
        }
      }
    }
    if (trou.length >= 4 && bordDoux <= bordTotal * 0.35 && ressembleAUnTrou(trou, versDehors, l, h)) trous.push(trou);
  }
  for (const t of trous) for (const p of t) efface[p] = 1;

  let restants = 0;
  const alpha = new Uint8Array(n);
  for (let p = 0; p < n; p++) alpha[p] = efface[p] ? 0 : data[p * 4 + 3];
  for (let p = 0; p < n; p++) {
    if (efface[p]) continue;
    restants++;
    const proches = voisins(p, l, h).filter((q) => efface[q]);
    if (!proches.length) continue;
    const local: Couleur = [0, 0, 0];
    for (const q of proches) {
      local[0] += data[q * 4];
      local[1] += data[q * 4 + 1];
      local[2] += data[q * 4 + 2];
    }
    local[0] /= proches.length;
    local[1] /= proches.length;
    local[2] /= proches.length;
    const i = p * 4;
    const d = ecart(data, i, local);
    if (d >= FONDU) continue;
    const a = Math.max(0, (d - TOLERANCE / 2) / (FONDU - TOLERANCE / 2));
    alpha[p] = Math.round(data[i + 3] * a);
    if (a > 0.05) {
      for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - (1 - a) * local[c]) / a)));
    }
  }
  if (restants < n * 0.01) throw new FondIntrouvable("Le logo semble entièrement de la couleur du fond : rien ne resterait visible.");
  for (let p = 0; p < n; p++) data[p * 4 + 3] = alpha[p];

  return sharp(data, { raw: { width: l, height: h, channels: 4 } })
    .trim({ threshold: 1 })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export async function luminanceMoyenne(png: Buffer): Promise<number> {
  const { data } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let somme = 0;
  let poids = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    if (a < 0.5) continue;
    somme += a * (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    poids += a;
  }
  return poids ? somme / poids : 0;
}
