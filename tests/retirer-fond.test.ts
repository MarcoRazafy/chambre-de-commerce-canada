import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { FondIntrouvable, luminanceMoyenne, retirerFond } from "@/lib/retirer-fond";

const image = (corps: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#fff"/>${corps}</svg>`)).png().toBuffer();

async function pixel(png: Buffer, x: number, y: number) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * 4;
  return { r: data[i], a: data[i + 3], largeur: info.width };
}

describe("suppression de l’arrière-plan du logo", () => {
  it("retire le fond et le trou d’une lettre, puis recadre", async () => {
    const sortie = await retirerFond(await image(`<rect x="20" y="20" width="60" height="60" fill="none" stroke="#111" stroke-width="10"/>`));
    const centre = await pixel(sortie, 32, 32);
    expect(centre.largeur).toBeLessThan(80);
    expect(centre.a).toBe(0);
  });

  it("garde le texte clair posé dans un badge sombre", async () => {
    const sortie = await retirerFond(await image(`<rect x="10" y="10" width="80" height="80" fill="#163254"/><rect x="40" y="40" width="20" height="20" fill="#fff"/>`));
    const centre = await pixel(sortie, 40, 40);
    expect(centre.a).toBe(255);
    expect(centre.r).toBeGreaterThan(240);
  });

  it("refuse une image sans fond uni", async () => {
    const transparent = await sharp({ create: { width: 40, height: 40, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    await expect(retirerFond(transparent)).rejects.toBeInstanceOf(FondIntrouvable);
  });

  it("mesure si le logo restant est clair", async () => {
    const blanc = await sharp({ create: { width: 4, height: 4, channels: 4, background: "#ffffff" } }).png().toBuffer();
    expect(await luminanceMoyenne(blanc)).toBeGreaterThan(0.9);
  });
});
