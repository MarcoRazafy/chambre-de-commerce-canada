import sharp from "sharp";

const TOLERANCE = 40;
const FONDU = 90;

export class FondIntrouvable extends Error {}

const distance = (d: Buffer, i: number, c: [number, number, number]) =>
  Math.sqrt((d[i] - c[0]) ** 2 + (d[i + 1] - c[1]) ** 2 + (d[i + 2] - c[2]) ** 2);

function couleurDuBord(d: Buffer, l: number, h: number): [number, number, number] | null {
  const comptes = new Map<string, { n: number; somme: [number, number, number] }>();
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
  if (!top || top.n < opaques * 0.4) return null;
  return [top.somme[0] / top.n, top.somme[1] / top.n, top.somme[2] / top.n];
}

export async function retirerFond(source: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(source).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const l = info.width;
  const h = info.height;
  const fond = couleurDuBord(data, l, h);
  if (!fond) throw new FondIntrouvable("Ce logo n’a pas de fond uni à retirer : il est peut-être déjà transparent.");

  const efface = new Uint8Array(l * h);
  const pile: number[] = [];
  const pousser = (p: number) => {
    if (efface[p]) return;
    const i = p * 4;
    if (data[i + 3] === 0 || distance(data, i, fond) <= TOLERANCE) {
      efface[p] = 1;
      pile.push(p);
    }
  };
  for (let x = 0; x < l; x++) {
    pousser(x);
    pousser((h - 1) * l + x);
  }
  for (let y = 0; y < h; y++) {
    pousser(y * l);
    pousser(y * l + l - 1);
  }
  while (pile.length) {
    const p = pile.pop()!;
    const x = p % l;
    const y = (p - x) / l;
    if (x > 0) pousser(p - 1);
    if (x < l - 1) pousser(p + 1);
    if (y > 0) pousser(p - l);
    if (y < h - 1) pousser(p + l);
  }

  let restants = 0;
  for (let p = 0; p < l * h; p++) {
    const i = p * 4;
    if (efface[p]) {
      data[i + 3] = 0;
      continue;
    }
    restants++;
    const x = p % l;
    const y = (p - x) / l;
    const auBord =
      (x > 0 && efface[p - 1]) || (x < l - 1 && efface[p + 1]) || (y > 0 && efface[p - l]) || (y < h - 1 && efface[p + l]);
    if (!auBord) continue;
    const dist = distance(data, i, fond);
    if (dist < FONDU) data[i + 3] = Math.round((data[i + 3] * (dist - TOLERANCE)) / (FONDU - TOLERANCE));
  }
  if (restants < l * h * 0.01) throw new FondIntrouvable("Le logo semble entièrement de la couleur du fond : rien ne resterait visible.");

  return sharp(data, { raw: { width: l, height: h, channels: 4 } })
    .trim({ threshold: 1 })
    .png({ compressionLevel: 9 })
    .toBuffer();
}
