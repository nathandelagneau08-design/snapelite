-- SnapElite : abonnements et générations.
-- À coller dans Supabase > SQL Editor, puis « Run ». Remplace la version précédente (crédits offerts) ;
-- sans danger si relancé.

-- 0. Nettoyage de la première version (crédits offerts à l'inscription) -------------

drop trigger  if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop function if exists public.consume_credit(uuid);
drop function if exists public.grant_credits(uuid, integer, text, text);
drop table    if exists public.credit_events;

-- 1. Tables -----------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.profiles drop column if exists credits;
alter table public.profiles
  add column if not exists previews_used           integer not null default 0,   -- essais gratuits consommés
  add column if not exists plan                    text check (plan in ('basic', 'pro')),
  add column if not exists plan_quota              integer not null default 0,   -- retouches incluses par mois
  add column if not exists used_in_period          integer not null default 0,   -- retouches utilisées ce mois
  add column if not exists period_end              timestamptz,                  -- fin de la période payée
  add column if not exists stripe_customer_id      text unique,
  add column if not exists stripe_subscription_id  text;

create table if not exists public.generations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  filename    text not null,
  request     text not null,
  created_at  timestamptz not null default now()
);

create index if not exists generations_user_idx on public.generations (user_id, created_at desc);

-- 2. Sécurité : chacun LIT ses lignes, personne ne peut les modifier depuis le navigateur -----

alter table public.profiles     enable row level security;
alter table public.generations  enable row level security;

drop policy if exists "profil: lecture du sien" on public.profiles;
create policy "profil: lecture du sien" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "générations: lecture des siennes" on public.generations;
create policy "générations: lecture des siennes" on public.generations
  for select to authenticated using (user_id = (select auth.uid()));

-- 3. Fonctions réservées au serveur ----------------------------------------------------

-- Réserve une retouche avant de générer.
-- Renvoie {"mode": "paid" | "preview" | "quota" | "paywall"}
--   paid     : abonné actif avec du quota, 1 retouche décomptée
--   preview  : pas abonné, 1 essai gratuit décompté (aperçu basse résolution, téléchargement verrouillé)
--   quota    : abonné, mais les retouches du mois sont épuisées
--   paywall  : pas abonné et plus d'essai gratuit
create or replace function public.begin_generation(p_user uuid, p_free_previews integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles%rowtype;
  active boolean;
begin
  insert into public.profiles (id) values (p_user) on conflict (id) do nothing;
  select * into p from public.profiles where id = p_user for update;

  active := p.plan is not null and p.period_end is not null and p.period_end > now();

  if active then
    if p.used_in_period < p.plan_quota then
      update public.profiles set used_in_period = used_in_period + 1 where id = p_user;
      return jsonb_build_object('mode', 'paid');
    end if;
    return jsonb_build_object('mode', 'quota');
  end if;

  if p.previews_used < p_free_previews then
    update public.profiles set previews_used = previews_used + 1 where id = p_user;
    return jsonb_build_object('mode', 'preview');
  end if;

  return jsonb_build_object('mode', 'paywall');
end;
$$;

-- Annule la réservation quand la génération échoue.
create or replace function public.refund_generation(p_user uuid, p_mode text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_mode = 'paid' then
    update public.profiles set used_in_period = greatest(used_in_period - 1, 0) where id = p_user;
  elsif p_mode = 'preview' then
    update public.profiles set previews_used = greatest(previews_used - 1, 0) where id = p_user;
  end if;
end;
$$;

-- Active, renouvelle ou arrête un abonnement (appelée par le webhook Stripe à l'étape suivante).
-- p_plan = null : abonnement terminé.
create or replace function public.set_subscription(
  p_user uuid, p_plan text, p_quota integer, p_period_end timestamptz,
  p_customer text, p_subscription text, p_reset_usage boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (p_user) on conflict (id) do nothing;
  update public.profiles
     set plan                   = p_plan,
         plan_quota             = case when p_plan is null then 0 else p_quota end,
         period_end             = p_period_end,
         stripe_customer_id     = coalesce(p_customer, stripe_customer_id),
         stripe_subscription_id = p_subscription,
         used_in_period         = case when p_reset_usage then 0 else used_in_period end
   where id = p_user;
end;
$$;

revoke all on function public.begin_generation(uuid, integer)  from public, anon, authenticated;
revoke all on function public.refund_generation(uuid, text)    from public, anon, authenticated;
revoke all on function public.set_subscription(uuid, text, integer, timestamptz, text, text, boolean)
  from public, anon, authenticated;

grant execute on function public.begin_generation(uuid, integer) to service_role;
grant execute on function public.refund_generation(uuid, text)   to service_role;
grant execute on function public.set_subscription(uuid, text, integer, timestamptz, text, text, boolean)
  to service_role;

-- 4. Droits d'accès aux tables ----------------------------------------------------------
-- Supabase n'ouvre plus automatiquement les nouvelles tables : on donne explicitement
-- au serveur (service_role) l'accès complet, et à l'utilisateur connecté la lecture seule
-- (limitée à ses lignes par les règles RLS ci-dessus).

grant usage on schema public to service_role, authenticated;
grant select, insert, update, delete on public.profiles, public.generations to service_role;
grant select on public.profiles, public.generations to authenticated;
