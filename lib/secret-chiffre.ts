import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { signer } from "@/lib/signature";

const VERSION = "v1";
const cle = () => Buffer.from(signer("cle", "secret-chiffre"), "base64url");

export function chiffrer(clair: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(), iv);
  const donnees = Buffer.concat([c.update(clair, "utf8"), c.final()]);
  return [VERSION, iv.toString("base64url"), c.getAuthTag().toString("base64url"), donnees.toString("base64url")].join(".");
}

export function dechiffrer(scelle: string): string | null {
  const [version, iv, etiquette, donnees] = scelle.split(".");
  if (version !== VERSION || !iv || !etiquette || donnees === undefined) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", cle(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(etiquette, "base64url"));
    return Buffer.concat([d.update(Buffer.from(donnees, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
