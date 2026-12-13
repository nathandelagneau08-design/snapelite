/* eslint-disable @next/next/no-img-element -- avatar GitHub distant, petit et déjà optimisé */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";

interface Profile {
  name: string;
  handle?: string;
  avatar?: string;
}

/** Avatar GitHub et menu de compte (retour à l'accueil, déconnexion). */
export function UserMenu() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      if (!u) return;
      const meta = u.user_metadata ?? {};
      setProfile({
        name: meta.full_name || meta.name || meta.user_name || u.email || "Compte",
        handle: meta.user_name ? `@${meta.user_name}` : u.email,
        avatar: meta.avatar_url,
      });
    });
  }, []);

  useEffect(() => {
    fetch("/api/billing/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setSubscribed(!!d?.subscribed))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function openPortal() {
    setPortalError(null);
    const res = await fetch("/api/billing/portal", { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (data?.url) window.location.assign(data.url);
    else setPortalError(data?.error ?? "Indisponible pour le moment.");
  }

  async function deleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: true }),
    }).catch(() => null);
    if (res?.ok) {
      await createSupabaseBrowser()?.auth.signOut().catch(() => {});
      router.replace("/");
      router.refresh();
      return;
    }
    const data = await res?.json().catch(() => ({}));
    setDeleteError(data?.error ?? "Connexion impossible. Réessaie.");
    setDeleting(false);
  }

  async function signOut() {
    setLeaving(true);
    await createSupabaseBrowser()?.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  const initial = profile?.name.charAt(0).toUpperCase() ?? "";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Mon compte"
        className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-canvas-2 text-[12px] font-medium text-ink shadow-[0_0_0_1px_var(--color-line)] transition-shadow hover:shadow-[0_0_0_1px_var(--color-faint)]"
      >
        {profile?.avatar ? <img src={profile.avatar} alt="" className="h-full w-full object-cover" /> : initial}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-50 w-60 origin-top-right animate-scale-in overflow-hidden rounded-[14px] bg-surface p-1.5 shadow-[0_0_0_1px_var(--color-line),0_16px_40px_-12px_rgba(0,0,0,0.25)]"
        >
          {profile && (
            <div className="px-3 pt-2 pb-3">
              <p className="truncate text-[14px] font-medium text-ink">{profile.name}</p>
              {profile.handle && <p className="mt-0.5 truncate text-[12px] text-muted">{profile.handle}</p>}
            </div>
          )}
          <div className="h-px bg-line" />
          <Link
            role="menuitem"
            href="/"
            className="mt-1.5 flex rounded-[9px] px-3 py-2 text-[13px] text-ink transition-colors hover:bg-canvas-2"
          >
            Accueil
          </Link>
          {subscribed && (
            <button
              role="menuitem"
              type="button"
              onClick={openPortal}
              className="flex w-full rounded-[9px] px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-canvas-2"
            >
              Gérer mon abonnement
            </button>
          )}
          {portalError && <p className="px-3 py-1.5 text-[12px] text-danger">{portalError}</p>}
          <button
            role="menuitem"
            type="button"
            onClick={signOut}
            disabled={leaving}
            className="flex w-full rounded-[9px] px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-canvas-2 disabled:opacity-50"
          >
            {leaving ? "Déconnexion…" : "Se déconnecter"}
          </button>

          <div className="mt-1.5 border-t border-line pt-1.5">
            {!confirmDelete ? (
              <button
                role="menuitem"
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex w-full rounded-[9px] px-3 py-2 text-left text-[13px] text-muted transition-colors hover:bg-canvas-2 hover:text-danger"
              >
                Supprimer mon compte
              </button>
            ) : (
              <div className="px-3 py-2">
                <p className="text-[12px] leading-snug text-muted">
                  Ton compte, tes photos et ton historique seront effacés définitivement, et ton abonnement résilié.
                </p>
                {deleteError && <p className="mt-2 text-[12px] text-danger">{deleteError}</p>}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={deleteAccount}
                    disabled={deleting}
                    className="rounded-full bg-danger px-3 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {deleting ? "Suppression…" : "Tout supprimer"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="rounded-full px-3 py-1.5 text-[12px] text-muted transition-colors hover:text-ink"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
