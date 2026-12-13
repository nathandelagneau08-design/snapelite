import "server-only";
import { randomBytes } from "node:crypto";
import { createSupabaseAdmin } from "./supabase/admin";

/** Bucket privé : aucune image n'est accessible sans passer par le serveur, qui vérifie l'abonnement. */
const BUCKET = "generations";

let bucketReady: Promise<void> | null = null;

function admin() {
  const client = createSupabaseAdmin();
  if (!client) throw new Error("SUPABASE_SECRET_KEY manquante : stockage des images impossible.");
  return client;
}

/** Crée le bucket au premier usage (sans effet s'il existe déjà). */
function ensureBucket(): Promise<void> {
  bucketReady ??= (async () => {
    const { error } = await admin().storage.createBucket(BUCKET, {
      public: false,
      fileSizeLimit: 30 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg"],
    });
    if (error && !/already exists|duplicate/i.test(error.message)) {
      bucketReady = null;
      throw new Error(`Stockage : ${error.message}`);
    }
  })();
  return bucketReady;
}

/** Enregistre l'image complète d'une génération. Renvoie son chemin : `<user>/<horodatage>-<aléa>.jpg`. */
export async function saveGenerationImage(userId: string, jpeg: Buffer): Promise<string> {
  await ensureBucket();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const path = `${userId}/${stamp}-${randomBytes(4).toString("hex")}.jpg`;
  const { error } = await admin().storage.from(BUCKET).upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(`Stockage : ${error.message}`);
  return path;
}

export async function readGenerationImage(path: string): Promise<{ data: Buffer; mime: string } | null> {
  await ensureBucket();
  const { data, error } = await admin().storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return { data: Buffer.from(await data.arrayBuffer()), mime: "image/jpeg" };
}

/** Supprime toutes les images d'un utilisateur (suppression de compte). */
export async function deleteUserImages(userId: string): Promise<void> {
  await ensureBucket();
  const storage = admin().storage.from(BUCKET);
  for (;;) {
    const { data, error } = await storage.list(userId, { limit: 100 });
    if (error) throw new Error(`Stockage : ${error.message}`);
    if (!data?.length) return;
    const { error: removeError } = await storage.remove(data.map((f) => `${userId}/${f.name}`));
    if (removeError) throw new Error(`Stockage : ${removeError.message}`);
  }
}
