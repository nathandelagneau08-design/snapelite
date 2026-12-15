/* eslint-disable @next/next/no-img-element -- photos locales (blob:/data:), next/image n'apporte rien ici */
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Arrow, Button } from "./ui/Button";
import { SegmentedControl } from "./ui/SegmentedControl";
import { BILLING_EVENT, OPEN_PAYWALL_EVENT } from "@/lib/plans";
import { Paywall } from "./Paywall";
import { GenerationLoader } from "./GenerationLoader";
import { SaveSheet } from "./SaveSheet";

type Phase = "idle" | "generating" | "done";
type View = "before" | "after";

interface EditResult {
  url: string;
  width: number;
  height: number;
  /** Aperçu basse résolution : le téléchargement est réservé aux abonnés. */
  locked: boolean;
  generationId?: string;
  /** Pas de vraie génération (plus d'essai ou de retouche) : on montre la photo d'origine très floutée. */
  teaser?: boolean;
  quota?: boolean;
  /** Le flou n'a pas pu être calculé à l'avance : on le fait en CSS (plus lourd). */
  cssBlur?: boolean;
}

interface PhotoMeta {
  name: string;
  width?: number;
  height?: number;
}

const MAX_BYTES = 25 * 1024 * 1024;
const MAX_REQUEST = 500;

/** Durée minimale de l'animation quand aucune vraie génération n'est lancée. */
const TEASER_MS = 14_000;
const MAX_REFERENCE = 10 * 1024 * 1024;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Copie très floue d'une photo, calculée dans le navigateur : on la réduit très fort puis on l'agrandit par étapes.
 * L'image obtenue est légère et déjà floue, donc aucun filtre CSS coûteux n'est nécessaire (fluide sur téléphone).
 */
async function blurredCopy(src: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const ratio = img.naturalHeight / img.naturalWidth;
  const widths = [26, 130, 540];
  let from: CanvasImageSource = img;
  let canvas = document.createElement("canvas");
  for (const w of widths) {
    canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = Math.max(1, Math.round(w * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(from, 0, 0, canvas.width, canvas.height);
    from = canvas;
  }
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("blob"))), "image/jpeg", 0.82),
  );
}

const isTouchDevice = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export function Studio() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [, setMeta] = useState<PhotoMeta | null>(null);
  const [request, setRequest] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<EditResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("after");
  const [holding, setHolding] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  const [paywall, setPaywall] = useState<"download" | "limit" | "upgrade" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reference, setReference] = useState<File | null>(null);
  const [referenceUrl, setReferenceUrl] = useState<string | null>(null);
  const [refDragging, setRefDragging] = useState(false);
  const [saveSheet, setSaveSheet] = useState<string | null>(null);
  /** Photo prête à être partagée : préparée d'avance, car le partage doit partir directement d'un appui. */
  const shareFile = useRef<File | null>(null);
  const refInput = useRef<HTMLInputElement>(null);
  const returnHandled = useRef(false);
  const submitRef = useRef<() => void>(() => {});
  const fileInput = useRef<HTMLInputElement>(null);
  const requestInput = useRef<HTMLTextAreaElement>(null);

  const busy = phase === "generating";
  const showBefore = holding || view === "before";

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [busy]);

  // « Gérer mon abonnement » (menu du compte) peut demander d'ouvrir le paywall pour changer d'offre.
  useEffect(() => {
    const open = () => setPaywall("upgrade");
    window.addEventListener(OPEN_PAYWALL_EVENT, open);
    return () => window.removeEventListener(OPEN_PAYWALL_EVENT, open);
  }, []);

  // Prépare la photo déverrouillée pour le partage / l'enregistrement sur téléphone.
  useEffect(() => {
    shareFile.current = null;
    if (!result || result.locked) return;
    let live = true;
    fetch(result.url)
      .then((r) => r.blob())
      .then((b) => {
        if (live) shareFile.current = new File([b], `snapelite-${Date.now()}.jpg`, { type: b.type || "image/jpeg" });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [result]);

  /** Après un paiement : attend l'activation, puis débloque la photo (affichée ou téléchargée selon le cas). */
  const finishPayment = useCallback(async (photo: string | null, how: "show" | "download") => {
    setPaywall(null);
    setNotice("Paiement reçu. Activation de ton abonnement…");
    for (let i = 0; i < 20; i++) {
      const status = await fetch("/api/billing/status").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (status?.subscribed) {
        window.dispatchEvent(new CustomEvent(BILLING_EVENT, { detail: status }));
        if (photo && /^[0-9a-f-]{36}$/i.test(photo)) {
          const res = await fetch(`/api/generations/${photo}/file`).catch(() => null);
          if (res?.ok) {
            const url = URL.createObjectURL(await res.blob());
            if (how === "download") {
              if (isTouchDevice()) {
                // Sur téléphone, un téléchargement automatique est souvent refusé : on affiche la photo à enregistrer.
                setSaveSheet(url);
                setNotice("Abonnement activé. Enregistre ta photo en pleine qualité.");
              } else {
                const a = document.createElement("a");
                a.href = url;
                a.download = `snapelite-${photo.slice(0, 8)}.jpg`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 10_000);
                setNotice("Abonnement activé. Ta photo en pleine qualité est téléchargée.");
              }
            } else {
              setResult((r) => (r ? { ...r, url, locked: false, teaser: false } : r));
              setRevealKey((k) => k + 1);
              setNotice("Abonnement activé. Ta photo est débloquée : tu peux la télécharger.");
            }
            return;
          }
        }
        if (how === "show") {
          // Aucune vraie génération n'existait (plus de retouche) : on la lance maintenant, la photo apparaît directement.
          setResult(null);
          setPhase("idle");
          setNotice("Paiement validé. On génère ta photo…");
          setTimeout(() => submitRef.current(), 100);
          return;
        }
        setNotice("Abonnement activé. Tu peux retoucher et télécharger en pleine qualité.");
        return;
      }
      await sleep(1500);
    }
    setNotice("Ton paiement est bien passé, mais l'activation prend du temps. Recharge la page dans une minute.");
  }, []);

  // Retour d'une page de paiement externe (certains moyens de paiement quittent le site).
  useEffect(() => {
    if (returnHandled.current) return;
    const params = new URLSearchParams(window.location.search);
    const pay = params.get("paiement");
    if (!pay) return;
    returnHandled.current = true;
    const photo = params.get("photo");
    window.history.replaceState(null, "", "/studio");
    if (pay === "ok") setTimeout(() => void finishPayment(photo, "download"), 0);
  }, [finishPayment]);

  useEffect(() => {
    submitRef.current = submit;
  });

  function replacePreview(url: string | null) {
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(url);
  }

  function focusRequest() {
    requestAnimationFrame(() => requestInput.current?.focus());
  }

  function loadFile(f: File) {
    const isHeic = /\.(heic|heif)$/i.test(f.name);
    if (!f.type.startsWith("image/") && !isHeic) {
      setError("Ce fichier n'est pas une photo.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("Photo trop lourde : 25 Mo maximum.");
      return;
    }
    setFile(f);
    setMeta({ name: f.name });
    replacePreview(URL.createObjectURL(f));
    setResult(null);
    setError(null);
    setPhase("idle");
    focusRequest();
  }

  function loadReference(f: File) {
    if (!f.type.startsWith("image/")) {
      setError("La photo de référence doit être une image.");
      return;
    }
    if (f.size > MAX_REFERENCE) {
      setError("Photo de référence trop lourde : 10 Mo maximum.");
      return;
    }
    if (referenceUrl) URL.revokeObjectURL(referenceUrl);
    setReference(f);
    setReferenceUrl(URL.createObjectURL(f));
    setError(null);
  }

  function clearReference() {
    if (referenceUrl) URL.revokeObjectURL(referenceUrl);
    setReference(null);
    setReferenceUrl(null);
  }

  async function submit() {
    if (busy) return;
    if (!file) {
      setError("Ajoute d'abord une photo.");
      fileInput.current?.click();
      return;
    }
    const text = request.trim();
    if (!text) {
      setError("Décris ce que tu veux changer.");
      focusRequest();
      return;
    }

    setError(null);
    setNotice(null);
    setResult(null);
    setElapsed(0);
    setSubmitted(text);
    setPhase("generating");

    const body = new FormData();
    body.append("image", file);
    body.append("request", text);
    if (reference) body.append("reference", reference);
    const started = Date.now();

    try {
      const res = await fetch("/api/edit", { method: "POST", body });
      if (res.status === 401) {
        router.push("/connexion?suite=/studio");
        return;
      }
      const data = await res.json().catch(() => ({ error: "Réponse invalide du serveur." }));
      if (data.billing) window.dispatchEvent(new CustomEvent(BILLING_EVENT, { detail: data.billing }));
      if (res.status === 402 && (data.paywall || data.quota) && preview) {
        // Plus d'essai ni de retouche : on déroule l'animation jusqu'au bout, puis la photo apparaît floutée et verrouillée.
        const blurring = blurredCopy(preview).catch(() => null);
        await sleep(Math.max(0, TEASER_MS - (Date.now() - started)));
        const blurred = await blurring;
        setResult({ url: blurred ?? preview, width: 0, height: 0, locked: true, teaser: true, quota: !!data.quota, cssBlur: !blurred });
        setView("after");
        setRevealKey((k) => k + 1);
        setPhase("done");
        setTimeout(() => setPaywall("limit"), 1300);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Une erreur est survenue.");
      setResult({ url: data.image, width: data.width, height: data.height, locked: !!data.locked, generationId: data.generationId });
      setView("after");
      setRevealKey((k) => k + 1);
      setPhase("done");
      // Résultat verrouillé : on le laisse apparaître floutée un instant, puis le paywall s'ouvre.
      if (data.locked) setTimeout(() => setPaywall("download"), 1600);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPhase("idle");
    }
  }

  async function continueWithResult() {
    if (!result) return;
    const blob = await (await fetch(result.url)).blob();
    setFile(new File([blob], "snapelite-retouche.jpg", { type: "image/jpeg" }));
    setMeta({ name: "Retouche précédente", width: result.width, height: result.height });
    replacePreview(result.url);
    setResult(null);
    setRequest("");
    setPhase("idle");
    focusRequest();
  }

  function editRequest() {
    setResult(null);
    setPhase("idle");
    focusRequest();
  }

  function newPhoto() {
    setFile(null);
    setMeta(null);
    replacePreview(null);
    setResult(null);
    setRequest("");
    setError(null);
    setPhase("idle");
    fileInput.current?.click();
  }

  async function download() {
    if (!result) return;
    if (result.locked) {
      setPaywall(result.teaser ? "limit" : "download");
      return;
    }
    // Téléphone : feuille de partage (« Enregistrer l'image »), sinon la photo s'affiche pour un appui long.
    if (isTouchDevice()) {
      const file = shareFile.current;
      if (file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (err) {
          if ((err as DOMException)?.name === "AbortError") return;
        }
      }
      setSaveSheet(result.url);
      return;
    }
    const a = document.createElement("a");
    a.href = result.url;
    a.download = `snapelite-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const holdHandlers = {
    onPointerDown: () => setHolding(true),
    onPointerUp: () => setHolding(false),
    onPointerLeave: () => setHolding(false),
    onPointerCancel: () => setHolding(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  return (
    <div
      className="mx-auto w-full max-w-[860px]"
      onDragOver={(e) => {
        e.preventDefault();
        if (!busy) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f && !busy) loadFile(f);
      }}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadFile(f);
          e.target.value = "";
        }}
      />

      {notice && (
        <div
          role="status"
          className="mb-4 flex animate-rise items-center justify-between gap-3 rounded-2xl bg-violet px-5 py-3 text-[14px] text-white"
        >
          {notice}
          <button type="button" onClick={() => setNotice(null)} aria-label="Fermer" className="text-white/70 hover:text-white">
            ×
          </button>
        </div>
      )}

      {/* Zone photo */}
      {!preview ? (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className={`group relative flex min-h-[340px] w-full flex-col items-center justify-center overflow-hidden rounded-[28px] border-2 border-dashed px-6 text-center transition-all duration-300 sm:min-h-[460px] ${
            dragging
              ? "scale-[1.01] border-violet bg-violet/10"
              : "border-violet/35 bg-surface hover:border-violet hover:bg-violet/5"
          }`}
        >
          <span className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-coral/20 blur-3xl" aria-hidden />
          <span className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-violet/20 blur-3xl" aria-hidden />
          <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-violet text-white shadow-[0_16px_40px_-12px_var(--color-violet)] transition-transform duration-300 ease-out-soft group-hover:-translate-y-1">
            <svg width="30" height="30" viewBox="0 0 20 20" fill="none" aria-hidden>
              <path d="M10 13.5V4M6 7.5 10 3.5l4 4M4 13v2.5h12V13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="relative mt-7 text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.03em] text-ink">Glisse ta photo ici</span>
          <span className="relative mt-2 text-[15px] text-muted">
            ou <span className="font-medium text-violet underline underline-offset-4">clique pour l&apos;importer</span>
          </span>
          <span className="relative mt-6 text-[12px] text-faint">JPG, PNG, WEBP ou HEIC · 25 Mo max.</span>
        </button>
      ) : (
        <figure
          className={`relative flex min-h-[300px] items-center justify-center rounded-[28px] p-3 transition-shadow sm:p-5 ${
            result?.locked && !showBefore ? "" : "overflow-hidden bg-canvas-2"
          } ${dragging ? "shadow-[0_0_0_3px_var(--color-violet)]" : result?.locked && !showBefore ? "" : "shadow-[0_0_0_1px_var(--color-line)]"}`}
        >
          {/* Verrouillé : halo de couleurs de la photo générée, derrière la photo. */}
          {result?.locked && !showBefore && (
            <img
              key={`glow-${revealKey}`}
              src={result.url}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none absolute top-1/2 left-1/2 h-[88%] w-[78%] max-w-[560px] -translate-x-1/2 -translate-y-1/2 scale-[1.2] transform-gpu animate-fade-in rounded-[40px] object-cover opacity-80 blur-[36px] saturate-[2.2]"
            />
          )}
          <div
            className={`relative animate-scale-in overflow-hidden rounded-[22px] ${result?.locked && !showBefore ? "shadow-[0_0_0_1px_rgba(255,255,255,0.14),0_30px_80px_-20px_rgba(0,0,0,0.7)]" : ""} ${phase === "done" && !result?.locked ? "cursor-grab active:cursor-grabbing" : ""}`}
            // Maintenir pour comparer : inutile (et gênant) sur une photo verrouillée, sinon le bouton « Débloquer » disparaît au toucher.
            {...(phase === "done" && !result?.locked ? holdHandlers : {})}
          >
            <img
              src={preview}
              alt="Ta photo"
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget;
                setMeta((m) => (m ? { ...m, width: img.naturalWidth, height: img.naturalHeight } : m));
              }}
              onError={() => setError("Aperçu indisponible pour ce format. La retouche reste possible.")}
              className={`block max-h-[min(68vh,640px)] w-auto max-w-full select-none transition-[opacity,filter] duration-700 ${
                busy ? "scale-[1.02] opacity-30 blur-md saturate-50" : result?.locked && !showBefore ? "opacity-0" : ""
              }`}
            />

            {result && (
              // Verrouillé : fondu simple porté par un conteneur (une animation qui garde son état final
              // forcerait l'opacité de l'image et garderait la version floue par-dessus « Avant »).
              <div key={revealKey} className={`absolute inset-0 ${result.locked ? "animate-fade-in" : ""}`}>
                <img
                  src={result.url}
                  alt="Résultat"
                  draggable={false}
                  className={`h-full w-full select-none object-cover transition-opacity duration-300 ${
                    result.locked ? "" : "animate-wipe"
                  } ${showBefore ? "opacity-0" : "opacity-100"} ${result.cssBlur ? "scale-110 blur-2xl" : ""}`}
                />
              </div>
            )}

            {result?.locked && !showBefore && (
              <>
                <img
                  src={result.url}
                  alt=""
                  aria-hidden
                  draggable={false}
                  style={{
                    WebkitMaskImage: "radial-gradient(ellipse at center, transparent 30%, #000 85%)",
                    maskImage: "radial-gradient(ellipse at center, transparent 30%, #000 85%)",
                  }}
                  className="pointer-events-none absolute inset-0 h-full w-full scale-125 transform-gpu object-cover blur-[22px] saturate-150"
                />
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(5,6,13,0.15),rgba(5,6,13,0.55))]" />
                <div className="absolute inset-0 flex items-center justify-center px-5">
                  <div className="flex w-full max-w-[280px] flex-col items-center rounded-[22px] bg-[#0b0d1c]/55 px-6 py-6 text-center shadow-[0_0_0_1px_rgba(255,255,255,0.12)] backdrop-blur-xl">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20">
                      <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
                        <rect x="3" y="7" width="10" height="7" rx="2" stroke="currentColor" strokeWidth="1.4" />
                        <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.4" />
                      </svg>
                    </span>
                    <p className="mt-3.5 text-[17px] font-semibold tracking-[-0.025em] text-white">Ta photo est prête</p>
                    <p className="mt-1 text-[12.5px] leading-snug text-white/60">Abonne-toi pour la voir et la télécharger en pleine qualité.</p>
                    <Button variant="cta" size="md" onClick={download} className="mt-4 w-full">
                      Débloquer ma photo
                    </Button>
                  </div>
                </div>
              </>
            )}

            {result && !(result.locked && !showBefore) && (
              <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-glow px-3 py-1 text-[11px] font-semibold text-[#17112e]">
                {showBefore ? "Avant" : "Après"}
              </span>
            )}

            {busy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-canvas/50 px-6 text-center">
                <GenerationLoader seconds={elapsed} />
              </div>
            )}
          </div>

          {!busy && phase !== "done" && (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="absolute top-4 right-4 rounded-full bg-surface px-4 py-2 text-[13px] font-medium text-ink shadow-[0_0_0_1px_var(--color-line)] transition-colors hover:bg-canvas"
            >
              Changer de photo
            </button>
          )}
        </figure>
      )}

      {error && (
        <p role="alert" className="mt-4 flex gap-2 text-[14px] leading-snug text-danger">
          <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
          {error}
        </p>
      )}

      {/* Résultat : actions */}
      {phase === "done" && result ? (
        <div className="mt-5 animate-fade-in rounded-[24px] bg-surface p-5 shadow-[0_0_0_1px_var(--color-line)] sm:p-6">
          <p className="text-[15px] text-muted">
            Ta demande&nbsp;: <span className="font-medium text-ink">«&nbsp;{submitted}&nbsp;»</span>
          </p>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl
              label="Comparer avec l'original"
              value={view}
              onChange={setView}
              className="sm:w-56"
              options={[
                { value: "before", label: "Avant" },
                { value: "after", label: "Après" },
              ]}
            />
            {!result.locked && (
              <Button size="lg" variant="cta" onClick={download}>
                Télécharger
              </Button>
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4">
            {!result.locked && (
              <Button variant="ghost" size="sm" onClick={continueWithResult} className="px-0">
                Continuer sur ce résultat
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={editRequest} className="px-0">
              Modifier la demande
            </Button>
            <Button variant="ghost" size="sm" onClick={newPhoto} className="px-0">
              Nouvelle photo
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="mt-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="flex flex-col gap-3 rounded-[24px] bg-surface p-3 shadow-[0_0_0_1px_var(--color-line)] transition-shadow focus-within:shadow-[0_0_0_2px_var(--color-violet)] sm:flex-row sm:items-end">
            <textarea
              ref={requestInput}
              value={request}
              disabled={busy}
              maxLength={MAX_REQUEST}
              rows={2}
              onChange={(e) => setRequest(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="Qu'est-ce que tu veux ajouter à la photo ? Ex : une Rolex Daytona à mon poignet droit"
              className="block min-h-[64px] w-full resize-none bg-transparent px-3 py-2 text-[16px] leading-relaxed text-ink placeholder:text-faint focus:outline-none disabled:opacity-60"
            />
            <Button type="submit" size="lg" variant="cta" disabled={busy} className="shrink-0 sm:min-w-[160px]">
              {busy ? <span className="tabular-nums">{elapsed} s…</span> : <>Générer <Arrow /></>}
            </Button>
          </div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setRefDragging(true);
            }}
            onDragLeave={(e) => {
              e.stopPropagation();
              setRefDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setRefDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f && !busy) loadReference(f);
            }}
            className={`mt-3 flex items-center gap-3 rounded-2xl border border-dashed px-3 py-2.5 transition-colors ${
              refDragging ? "border-glow bg-glow/10" : "border-line hover:border-violet/50"
            }`}
          >
            <input
              ref={refInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadReference(f);
                e.target.value = "";
              }}
            />
            {referenceUrl ? (
              <>
                <img src={referenceUrl} alt="Photo de référence" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                <p className="min-w-0 flex-1 text-[13px] leading-snug text-muted">
                  <span className="font-medium text-ink">Photo de référence ajoutée.</span> Le modèle reproduira cet objet précisément.
                </p>
                <button type="button" onClick={clearReference} disabled={busy} className="shrink-0 rounded-full px-3 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/10 hover:text-ink">
                  Retirer
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => refInput.current?.click()}
                className="flex w-full items-center gap-3 text-left text-[13px] text-muted transition-colors hover:text-ink"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-[20px] text-violet">+</span>
                <span className="flex-1 leading-snug">
                  <span className="font-medium text-ink">Ajouter une photo de référence</span> <span className="text-faint">(optionnel)</span>
                  <br />
                  <span className="text-faint">Dépose une photo de l&apos;objet exact que tu veux (montre, sac, voiture…).</span>
                </span>
              </button>
            )}
          </div>
          <p className="mt-3 text-center text-[12px] text-faint">
            {busy ? "Environ 40 secondes. Garde cette page ouverte." : "Plus c'est précis (modèle, couleur, endroit), plus c'est réaliste."}
          </p>
        </form>
      )}

      {saveSheet && <SaveSheet url={saveSheet} onClose={() => setSaveSheet(null)} />}

      <Paywall
        open={paywall !== null}
        reason={paywall ?? "download"}
        generationId={result?.generationId}
        onClose={() => setPaywall(null)}
        onPaid={() => void finishPayment(result?.generationId ?? null, "show")}
      />
    </div>
  );
}
