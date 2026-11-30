import { useEffect, useId, useRef, useState } from "react";
import { Cocotte, type CocotteState } from "@/components/mascot/Cocotte";
import "./demo-notice.css";

/**
 * Avertissement « site de démonstration » (DA Cocotte).
 * - À l'arrivée (une fois par visite, après l'intro Plav') : Cocotte fait coucou avec une bulle
 *   qui prévient que tous les événements sont fictifs.
 * - Sur toutes les pages : une pastille permanente ; un clic rouvre l'avertissement.
 * Affichage uniquement : ne bloque ni ne modifie aucune fonctionnalité.
 */

const SEEN_KEY = "plav-demo-notice-seen";
/** Durée de l'intro Plav' (PlavIntro) : l'avertissement arrive juste après. */
const AFTER_INTRO_MS = 3000;
const AFTER_INTRO_REDUCED_MS = 950;

export function DemoNotice() {
  const [open, setOpen] = useState(false);
  const [pose, setPose] = useState<CocotteState>("apparition");
  const titleId = useId();
  const descId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  // Première arrivée de la visite : on ouvre après l'intro.
  useEffect(() => {
    let seen = false;
    try { seen = window.sessionStorage.getItem(SEEN_KEY) === "1"; } catch { /* stockage indisponible */ }
    if (seen) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setOpen(true), reduced ? AFTER_INTRO_REDUCED_MS : AFTER_INTRO_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Cocotte : apparaît, fait coucou, puis reste au repos.
  useEffect(() => {
    if (!open) return;
    setPose("apparition");
    const t1 = window.setTimeout(() => setPose("coucou"), 450);
    const t2 = window.setTimeout(() => setPose("repos"), 1500);
    buttonRef.current?.focus();
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [open]);

  function close() {
    try { window.sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* ignoré */ }
    setOpen(false);
    returnFocus.current?.focus?.();
    returnFocus.current = null;
  }

  function reopen() {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }

  return (
    <>
      {/* Pastille permanente, sur toutes les pages */}
      <button type="button" onClick={reopen} className="dn-pill" aria-label="Site de démonstration : tous les événements sont fictifs, ne t'inscris pas. Afficher l'avertissement.">
        <span className="dn-pill-cocotte" aria-hidden="true"><Cocotte state="repos" /></span>
        <span className="dn-pill-text">
          <strong>Démo</strong>
          <span className="dn-pill-long"> · tous les événements sont fictifs, ne t'inscris pas</span>
          <span className="dn-pill-short"> · événements fictifs, ne t'inscris pas</span>
        </span>
      </button>

      {open && (
        <div className="dn-overlay" onKeyDown={(e) => e.key === "Escape" && close()}>
          <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId} className="dn-scene">
            <div className="dn-bubble">
              <p id={titleId} className="dn-title">Psst… Plav' est en démo&nbsp;!</p>
              <p id={descId} className="dn-text">
                Tous les événements que tu vois sont <strong>fictifs</strong> : ce sont des exemples pour tester
                la plateforme. <strong>Ne t'inscris pas</strong> et n'achète aucun billet, ces soirées n'existent pas.
              </p>
            </div>
            <div className="dn-cocotte" aria-hidden="true"><Cocotte state={pose} /></div>
            <button ref={buttonRef} type="button" onClick={close} className="dn-ok">
              J'ai compris
            </button>
          </div>
        </div>
      )}
    </>
  );
}
