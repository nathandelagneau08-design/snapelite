import "server-only";
import { FREE_PREVIEWS, planById, type BillingStatus } from "./plans";
import { createSupabaseAdmin } from "./supabase/admin";
import { createSupabaseServer } from "./supabase/server";

export type GenerationMode = "paid" | "preview" | "quota" | "paywall";

export class BillingUnavailableError extends Error {
  constructor() {
    super("La facturation n'est pas configurée (SUPABASE_SECRET_KEY manquante dans .env.local).");
  }
}

/** État d'abonnement de l'utilisateur connecté (lu avec sa propre session : il ne voit que sa ligne). */
export async function getBillingStatus(userId: string): Promise<BillingStatus> {
  const empty: BillingStatus = { subscribed: false, plan: null, quota: 0, used: 0, previewsLeft: FREE_PREVIEWS };
  const supabase = await createSupabaseServer();
  if (!supabase) return empty;

  const { data } = await supabase
    .from("profiles")
    .select("plan, plan_quota, used_in_period, period_end, previews_used")
    .eq("id", userId)
    .maybeSingle();
  if (!data) return empty;

  const plan = planById(data.plan);
  const subscribed = !!plan && !!data.period_end && new Date(data.period_end).getTime() > Date.now();
  return {
    subscribed,
    plan: subscribed ? plan!.id : null,
    quota: subscribed ? data.plan_quota : 0,
    used: subscribed ? data.used_in_period : 0,
    previewsLeft: Math.max(FREE_PREVIEWS - data.previews_used, 0),
  };
}

/** Réserve une retouche avant la génération (atomique côté base). */
export async function beginGeneration(userId: string): Promise<GenerationMode> {
  const admin = createSupabaseAdmin();
  if (!admin) throw new BillingUnavailableError();
  const { data, error } = await admin.rpc("begin_generation", { p_user: userId, p_free_previews: FREE_PREVIEWS });
  if (error) throw new Error(`Facturation : ${error.message}`);
  return (data as { mode: GenerationMode }).mode;
}

/** Annule la réservation quand la génération échoue. Ne lève jamais : on log et on continue. */
export async function refundGeneration(userId: string, mode: GenerationMode): Promise<void> {
  try {
    const admin = createSupabaseAdmin();
    if (!admin) return;
    const { error } = await admin.rpc("refund_generation", { p_user: userId, p_mode: mode });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("Remboursement de la retouche impossible :", err);
  }
}

/** Enregistre la génération (nom du fichier haute résolution) pour pouvoir la débloquer plus tard. */
export async function recordGeneration(userId: string, filename: string, request: string): Promise<string> {
  const admin = createSupabaseAdmin();
  if (!admin) throw new BillingUnavailableError();
  const { data, error } = await admin.from("generations").insert({ user_id: userId, filename, request }).select("id").single();
  if (error) throw new Error(`Enregistrement : ${error.message}`);
  return data.id;
}

/** Nom du fichier d'une génération appartenant à l'utilisateur (RLS : seules les siennes sont visibles). */
export async function getGenerationFilename(userId: string, generationId: string): Promise<string | null> {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase
    .from("generations")
    .select("filename")
    .eq("id", generationId)
    .eq("user_id", userId)
    .maybeSingle();
  return data?.filename ?? null;
}
