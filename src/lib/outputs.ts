import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Anciennes générations enregistrées sur disque, avant le passage à Supabase Storage.
 * Les nouvelles images vont dans lib/storage.ts ; ce lecteur ne sert plus qu'aux fichiers de test existants.
 */
const OUTPUT_DIR = path.join(process.cwd(), "outputs");
const SAFE_NAME = /^[A-Za-z0-9._-]+\.(jpg|png|webp)$/;

/** Relit une image locale. Le nom est validé : aucun chemin ne peut sortir de ./outputs. */
export async function readOutputImage(filename: string): Promise<{ data: Buffer; mime: string } | null> {
  if (!SAFE_NAME.test(filename)) return null;
  try {
    const data = await readFile(path.join(OUTPUT_DIR, filename));
    const ext = filename.split(".").pop()!;
    return { data, mime: ext === "jpg" ? "image/jpeg" : `image/${ext}` };
  } catch {
    return null;
  }
}
