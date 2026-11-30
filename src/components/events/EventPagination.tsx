import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Nombre d'événements par page dans la mosaïque. */
export const EVENTS_PER_PAGE = 12;

/**
 * Découpe une liste (déjà filtrée et triée) en pages.
 * Revient à la page 1 dès que la liste change (recherche, filtres, tri).
 */
export function usePagedEvents<T extends { id: string }>(items: T[], perPage = EVENTS_PER_PAGE) {
  const [page, setPage] = useState(1);
  const idsKey = items.map((e) => e.id).join(",");
  useEffect(() => { setPage(1); }, [idsKey]);

  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => items.slice((current - 1) * perPage, current * perPage),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idsKey, current, perPage],
  );
  return { page: current, pageCount, pageItems, setPage };
}

/** Numéros affichés : 1 … 4 5 6 … 12 */
function pageList(page: number, count: number): (number | "…")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(count - 1, page + 1);
  if (from > 2) out.push("…");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < count - 1) out.push("…");
  out.push(count);
  return out;
}

type Props = {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  /** Élément remonté en haut de l'écran au changement de page (le début de la liste). */
  scrollTarget?: React.RefObject<HTMLElement | null>;
};

export function EventPagination({ page, pageCount, onChange, scrollTarget }: Props) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = scrollTarget?.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top + window.scrollY - 120; // sous la barre du haut
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  }, [page, scrollTarget]);

  if (pageCount <= 1) return null;

  const btn = "tap inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors";
  return (
    <nav aria-label="Pages d'événements" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label="Page précédente"
        className={`${btn} border border-bordure bg-blanc text-bordeaux-600 hover:bg-creme disabled:pointer-events-none disabled:opacity-40`}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      {pageList(page, pageCount).map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-sm text-encre/60" aria-hidden="true">…</span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? "page" : undefined}
            aria-label={`Page ${p}`}
            className={`${btn} ${p === page
              ? "bg-bordeaux-600 text-blanc"
              : "border border-bordure bg-blanc text-bordeaux-600 hover:bg-creme"}`}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount}
        aria-label="Page suivante"
        className={`${btn} border border-bordure bg-blanc text-bordeaux-600 hover:bg-creme disabled:pointer-events-none disabled:opacity-40`}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
