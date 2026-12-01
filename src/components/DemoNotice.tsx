import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
/** Position de la pastille choisie par la personne (glisser-déposer), gardée entre les visites. */
const POS_KEY = "plav-demo-pill-pos";
/** En dessous de ce déplacement (px), c'est un clic, pas un glisser. */
const DRAG_THRESHOLD = 6;
const EDGE = 8;

type Pos = { x: number; y: number };

function clampPos(p: Pos, el: HTMLElement | null): Pos {
  const w = el?.offsetWidth ?? 0;
  const h = el?.offsetHeight ?? 0;
  return {
    x: Math.min(Math.max(EDGE, p.x), Math.max(EDGE, window.innerWidth - w - EDGE)),
    y: Math.min(Math.max(EDGE, p.y), Math.max(EDGE, window.innerHeight - h - EDGE)),
  };
}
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
  const pillRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const lastPos = useRef<Pos | null>(null);

  // Position mémorisée, recalée si la fenêtre a changé de taille.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(POS_KEY);
      if (raw) {
        const p = JSON.parse(raw) as Pos;
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) setPos(clampPos(p, pillRef.current));
      }
    } catch { /* ignoré */ }
    const onResize = () => setPos((p) => (p ? clampPos(p, pillRef.current) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { startX: e.clientX, startY: e.clientY, originX: r.left, originY: r.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!d.moved) { d.moved = true; setDragging(true); }
    const next = clampPos({ x: d.originX + dx, y: d.originY + dy }, pillRef.current);
    lastPos.current = next;
    setPos(next);
  }

  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!d?.moved) return;
    setDragging(false);
    justDragged.current = true; // le clic qui suit le glisser ne doit pas ouvrir l'avertissement
    try { if (lastPos.current) window.localStorage.setItem(POS_KEY, JSON.stringify(lastPos.current)); } catch { /* ignoré */ }
  }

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
    if (justDragged.current) { justDragged.current = false; return; }
    returnFocus.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }

  return (
    <>
      {/* Pastille permanente, sur toutes les pages */}
      <button
        ref={pillRef}
        type="button"
        onClick={reopen}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={`dn-pill${dragging ? " is-dragging" : ""}`}
        style={pos ? { left: pos.x, top: pos.y, right: "auto", bottom: "auto" } : undefined}
        title="Tu peux la faire glisser où tu veux"
        aria-label="Site de démonstration : tous les événements sont fictifs, ne t'inscris pas. Afficher l'avertissement.">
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
