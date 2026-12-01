import { Link } from "@tanstack/react-router";
import { Capacitor } from "@capacitor/core";
import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandName } from "@/components/BrandName";
import { ManageCookiesButton } from "@/components/ManageCookiesButton";
import { CONTACT_EMAIL, DISCOVER_LINKS, LEGAL_LINKS } from "@/lib/contact";

/**
 * Pied de page affiché aussi une fois connecté : contact, découverte, pages légales.
 * Bande bordeaux 800 arrondie, logo clair, liens rangés en colonnes, accents jaune 300.
 * Couleurs et typographies de la charte uniquement (plav-tokens.css).
 */
const linkClass =
  "text-blanc/80 transition-colors hover:text-jaune-300 focus-visible:text-jaune-300 focus-visible:outline-none";

export function AppFooter({ className }: { className?: string }) {
  // App mobile : pas d'encadré, on garde seulement l'espace au-dessus de la barre d'onglets.
  if (Capacitor.isNativePlatform()) return <div aria-hidden="true" className={cn("pb-6", className)} />;
  return (
    <footer className={cn("relative px-4 pb-6 pt-4 lg:px-8", className)}>
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[var(--radius-carte)] bg-bordeaux-800 text-sm text-blanc shadow-[var(--ombre-carte)]">
        {/* Liseré jaune, rappel de la pastille et des bulles de Cocotte */}
        <div aria-hidden="true" className="h-1 bg-jaune-300" />

        <div className="grid grid-cols-2 gap-x-6 gap-y-8 px-6 py-8 md:grid-cols-[1.2fr_1fr_1fr] md:px-10">
          <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
            <BrandName onDark className="h-7 self-start" />
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-2 self-start rounded-[var(--radius-pilule)] bg-blanc/10 px-4 py-2 font-semibold text-blanc transition-colors hover:bg-jaune-300 hover:text-bordeaux-800"
            >
              <Mail className="h-4 w-4" />
              {CONTACT_EMAIL}
            </a>
          </div>

          <nav aria-label="Découvrir Plav'">
            <ul className="space-y-2.5">
              {DISCOVER_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className={linkClass}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Informations légales">
            <ul className="space-y-2.5">
              {LEGAL_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className={linkClass}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-blanc/15 px-6 py-4 text-xs text-blanc/60 sm:flex-row sm:items-center sm:justify-between md:px-10">
          <span>© {new Date().getFullYear()} Plav'</span>
          <ManageCookiesButton className="font-semibold text-blanc/80 hover:text-jaune-300" />
        </div>
      </div>
    </footer>
  );
}
