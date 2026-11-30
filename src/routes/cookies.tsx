import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicPage, LegalSection } from "@/components/PublicPage";
import { ManageCookiesButton } from "@/components/ManageCookiesButton";
import { CONTACT_EMAIL } from "@/lib/contact";

export const Route = createFileRoute("/cookies")({
  component: CookiesPage,
  head: () => ({ meta: [{ title: "Politique de cookies — Plav'" }] }),
});

const NECESSAIRES: [string, string, string][] = [
  [
    "Session de connexion (Supabase)",
    "Te garder connecté(e) et sécuriser ton compte",
    "Jusqu'à la déconnexion",
  ],
  ["plav_cookie_consent", "Mémoriser ton choix sur les cookies", "6 mois, puis on te redemande"],
  [
    "Préférences d'affichage",
    "Garder tes réglages d'interface (menu, réservation en cours)",
    "Le temps de ta navigation ou jusqu'à modification",
  ],
  [
    "Cache du scanner (organisateurs)",
    "Scanner les billets sans connexion le jour J",
    "Effacé à la déconnexion et après l'événement",
  ],
];

const AUDIENCE: [string, string, string][] = [
  [
    "_ga",
    "Distinguer les visiteurs de façon statistique (identifiant aléatoire, pas ton nom ni ton email)",
    "13 mois maximum",
  ],
  ["_ga_<ID>", "Garder l'état de ta visite (session) pour Google Analytics 4", "13 mois maximum"],
];

function CookieTable({
  rows,
  head,
}: {
  rows: [string, string, string][];
  head: [string, string, string];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-bordure">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-creme text-bordeaux-800">
          <tr>
            {head.map((h) => (
              <th key={h} className="p-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b, c]) => (
            <tr key={a} className="border-t border-bordure align-top">
              <td className="p-3 font-medium">{a}</td>
              <td className="p-3">{b}</td>
              <td className="p-3">{c}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CookiesPage() {
  const mail = (
    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
  return (
    <PublicPage
      title="Politique de cookies"
      updated="30 novembre 2026"
      intro={
        <p>Quels cookies Plav' utilise, pourquoi, combien de temps, et comment changer d'avis.</p>
      }
    >
      <LegalSection title="C'est quoi, un cookie ?">
        <p>
          Un petit fichier (ou une donnée du navigateur) enregistré quand tu visites un site.
          Certains sont indispensables au fonctionnement, d'autres servent à mesurer l'audience :
          ceux-là ne sont déposés qu'avec ton accord.
        </p>
      </LegalSection>

      <LegalSection title="Cookies nécessaires (toujours actifs)">
        <p>Sans eux, le site ne fonctionne pas. Ils ne demandent pas ton accord.</p>
        <CookieTable rows={NECESSAIRES} head={["Cookie / stockage", "À quoi il sert", "Durée"]} />
      </LegalSection>

      <LegalSection title="Mesure d'audience (avec ton accord)">
        <p>
          Avec ton accord, nous utilisons <strong>Google Analytics 4</strong> (Google Ireland Ltd)
          pour savoir quelles pages sont consultées et quelles actions sont faites (inscription,
          création d'événement, réservation…), de façon statistique. Cela nous aide à améliorer
          Plav'.
        </p>
        <CookieTable rows={AUDIENCE} head={["Cookie", "À quoi il sert", "Durée"]} />
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Aucun cookie de mesure n'est déposé avant ton accord, et aucun script Google n'est
            chargé.
          </li>
          <li>Nous n'envoyons jamais ton nom, ton email ou ton téléphone à Google.</li>
          <li>
            Pas de publicité, pas de ciblage : les options publicitaires de Google restent
            désactivées.
          </li>
          <li>
            Les données peuvent être traitées aux États-Unis ; ce transfert est encadré par le Data
            Privacy Framework UE–États-Unis. Les données de Google Analytics sont conservées 14 mois
            au plus.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Changer d'avis">
        <p>
          Ton choix est gardé 6 mois, puis nous te le redemandons. Tu peux le modifier à tout moment
          : si tu retires ton accord, la mesure s'arrête et les cookies <code>_ga</code> sont
          supprimés.
        </p>
        <ManageCookiesButton className="inline-flex h-11 items-center rounded-[var(--radius-moyen)] bg-bordeaux-600 px-5 text-sm font-semibold text-blanc hover:bg-bordeaux-700" />
        <p>
          Tu peux aussi supprimer les cookies dans les réglages de ton navigateur. Pour toute
          question : {mail}. Voir aussi la{" "}
          <Link to="/confidentialite" className="underline">
            politique de confidentialité
          </Link>
          .
        </p>
      </LegalSection>
    </PublicPage>
  );
}
