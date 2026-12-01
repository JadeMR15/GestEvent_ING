import { Link } from "@tanstack/react-router";
import { ChevronRight, FileText, Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ManageCookiesButton } from "@/components/ManageCookiesButton";
import { CONTACT_EMAIL, LEGAL_LINKS } from "@/lib/contact";

/**
 * Paramètres de l'app mobile : liens d'aide, pages légales, cookies et contact.
 * Dans l'app, le pied de page n'est pas affiché : c'est ici qu'on les retrouve
 * (la politique de confidentialité doit être accessible dans l'app pour l'App Store).
 */
const rowClass =
  "flex w-full items-center justify-between gap-3 px-4 py-3.5 text-sm font-medium text-encre transition-colors hover:bg-creme active:bg-creme";

export function LegalLinksCard() {
  return (
    <Card className="border-2 shadow-elegant">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" />Aide et infos légales</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-bordure overflow-hidden rounded-[var(--radius-moyen)] border border-bordure">
          {LEGAL_LINKS.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className={rowClass}>
                {l.label}
                <ChevronRight className="h-4 w-4 text-gris-chaud" />
              </Link>
            </li>
          ))}
          <li>
            <ManageCookiesButton
              label="Gérer mes cookies"
              className={rowClass}
            />
          </li>
          <li>
            <a href={`mailto:${CONTACT_EMAIL}`} className={rowClass}>
              <span className="inline-flex items-center gap-2"><Mail className="h-4 w-4 text-bordeaux-600" />{CONTACT_EMAIL}</span>
              <ChevronRight className="h-4 w-4 text-gris-chaud" />
            </a>
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}
