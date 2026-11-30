import { useEffect, useId, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Cookie } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  CONSENT_CHANGED_EVENT,
  OPEN_COOKIE_SETTINGS_EVENT,
  readConsent,
  saveConsent,
  type ConsentChoice,
} from "@/lib/consent";
import { applyAnalyticsConsent, GA_MEASUREMENT_ID, trackPageView } from "@/lib/analytics";
import { Cocotte } from "@/components/mascot/Cocotte";
import "./cookie-banner.css";

/**
 * Bandeau de consentement cookies (RGPD / CNIL) + suivi des pages vues.
 * - « Tout accepter » et « Tout refuser » : même taille, même style, même niveau.
 * - « Personnaliser » : nécessaires (toujours actifs) / mesure d'audience.
 * - Réouvert par « Gérer mes cookies » (pied de page, page Politique de cookies).
 * Monté une seule fois, dans le layout racine.
 */
export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [consent, setConsent] = useState<ConsentChoice | null>(null);
  const [reopened, setReopened] = useState(false);
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  // Décor (ESSAI) : Cocotte en pause quand l'onglet n'est pas visible.
  const [tabHidden, setTabHidden] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onVis = () => setTabHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [open]);

  // Démarrage : applique un choix encore valide, sinon affiche le bandeau.
  useEffect(() => {
    const saved = readConsent();
    setConsent(saved);
    if (saved) applyAnalyticsConsent(saved.analytics);
    else setOpen(true);

    const onChanged = (e: Event) => setConsent((e as CustomEvent<ConsentChoice>).detail);
    const onOpen = () => {
      const current = readConsent();
      setAnalytics(current?.analytics ?? false);
      setCustom(true);
      setReopened(true);
      returnFocus.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };
    window.addEventListener(CONSENT_CHANGED_EVENT, onChanged);
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    return () => {
      window.removeEventListener(CONSENT_CHANGED_EVENT, onChanged);
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    };
  }, []);

  // Rouvert depuis un lien : le focus clavier va dans le bandeau.
  useEffect(() => {
    if (open && reopened)
      panelRef.current?.querySelector<HTMLElement>("button, [href], [role='switch']")?.focus();
  }, [open, reopened]);

  // Pages vues : un page_view à chaque changement de route (SPA), et dès que l'accord est donné.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (consent?.analytics) trackPageView(pathname);
  }, [pathname, consent]);

  function decide(value: boolean) {
    applyAnalyticsConsent(value);
    saveConsent(value);
    setOpen(false);
    setCustom(false);
    setReopened(false);
    returnFocus.current?.focus?.();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    // Échap ferme seulement si un choix existe déjà (sinon il faut répondre).
    if (e.key === "Escape" && consent) {
      setOpen(false);
      setCustom(false);
      setReopened(false);
      returnFocus.current?.focus?.();
    }
  }

  if (!open) return null;

  const btn =
    "h-11 flex-1 rounded-[var(--radius-moyen)] bg-bordeaux-600 px-5 text-sm text-blanc hover:bg-bordeaux-700 sm:flex-none sm:min-w-[11rem]";

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onKeyDown={onKeyDown}
      className="fixed inset-x-0 bottom-0 z-[70] px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:px-6 sm:pb-6"
    >
      <div className="relative mx-auto max-w-3xl rounded-[var(--radius-carte)] border border-bordure bg-blanc p-5 text-encre shadow-[var(--ombre-menu)] sm:p-6">
        {/* Décor (ESSAI design) : Cocotte debout sur le bord, qui mange un cookie */}
        <div className={`cb-cocotte ${tabHidden ? "cb-cocotte--paused" : ""}`} aria-hidden="true">
          <Cocotte state="mange" paused={tabHidden} />
        </div>
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-jaune-100 text-bordeaux-600"
            aria-hidden="true"
          >
            <Cookie className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-semibold text-bordeaux-800">
              Cookies et mesure d'audience
            </h2>
            <p id={descId} className="mt-1 text-sm leading-relaxed">
              Plav' utilise des cookies nécessaires à son fonctionnement. Avec ton accord, nous
              mesurons aussi l'audience (Google Analytics) pour améliorer le site : pas de
              publicité, pas de revente. Tu peux changer d'avis à tout moment.{" "}
              <Link to="/cookies" className="font-semibold underline hover:text-bordeaux-600">
                Politique de cookies
              </Link>
            </p>
          </div>
        </div>

        {custom && (
          <fieldset className="mt-4 space-y-2">
            <legend className="sr-only">Catégories de cookies</legend>
            <div className="flex items-center justify-between gap-4 rounded-[var(--radius-moyen)] border border-bordure bg-fond px-4 py-3">
              <div>
                <p className="text-sm font-semibold" id={`${titleId}-nec`}>
                  Nécessaires
                </p>
                <p className="text-xs text-gris-chaud">
                  Connexion, sécurité, préférences. Toujours actifs.
                </p>
              </div>
              <Switch
                checked
                disabled
                aria-labelledby={`${titleId}-nec`}
                className="data-[state=checked]:bg-bordeaux-600"
              />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-[var(--radius-moyen)] border border-bordure bg-fond px-4 py-3">
              <div>
                <p className="text-sm font-semibold" id={`${titleId}-ana`}>
                  Mesure d'audience
                </p>
                <p className="text-xs text-gris-chaud">
                  Google Analytics : pages vues et actions clés, de façon statistique.
                  {!GA_MEASUREMENT_ID && " (Pas encore activée sur ce site.)"}
                </p>
              </div>
              <Switch
                checked={analytics}
                onCheckedChange={setAnalytics}
                aria-labelledby={`${titleId}-ana`}
                className="data-[state=checked]:bg-bordeaux-600"
              />
            </div>
          </fieldset>
        )}

        <div className="mt-4 flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
          {custom ? (
            <Button
              type="button"
              onClick={() => setCustom(false)}
              variant="ghost"
              className="h-11 text-sm text-bordeaux-600 underline sm:mr-auto"
            >
              Retour
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => setCustom(true)}
              variant="ghost"
              className="h-11 text-sm text-bordeaux-600 underline sm:mr-auto"
            >
              Personnaliser
            </Button>
          )}
          {custom && (
            <Button
              type="button"
              onClick={() => decide(analytics)}
              variant="outline"
              className="h-11 rounded-[var(--radius-moyen)] px-5 text-sm"
            >
              Enregistrer mes choix
            </Button>
          )}
          <div className="flex gap-2">
            <Button type="button" onClick={() => decide(false)} className={btn}>
              Tout refuser
            </Button>
            <Button type="button" onClick={() => decide(true)} className={btn}>
              Tout accepter
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
