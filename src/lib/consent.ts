/**
 * Consentement cookies (RGPD / CNIL).
 *
 * Le choix est gardé dans le localStorage avec sa date, et redemandé au bout de 6 mois
 * (durée recommandée par la CNIL). Tant qu'aucun choix valide n'existe, rien n'est mesuré.
 */

const STORAGE_KEY = "plav_cookie_consent";
const CONSENT_VERSION = 1;
/** 6 mois : au-delà, on redemande. */
export const CONSENT_MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;

/** Événement DOM émis quand le choix change (bandeau, page Politique de cookies). */
export const CONSENT_CHANGED_EVENT = "plav:consent-changed";
/** Événement DOM qui demande de rouvrir le bandeau (« Gérer mes cookies »). */
export const OPEN_COOKIE_SETTINGS_EVENT = "plav:open-cookie-settings";

export type ConsentChoice = {
  version: number;
  /** Mesure d'audience (Google Analytics 4). Les cookies nécessaires sont toujours actifs. */
  analytics: boolean;
  /** Date du choix, ISO 8601. */
  date: string;
};

/** Le choix enregistré s'il existe et a moins de 6 mois ; sinon null (il faut redemander). */
export function readConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentChoice>;
    if (parsed.version !== CONSENT_VERSION || typeof parsed.analytics !== "boolean" || !parsed.date)
      return null;
    const age = Date.now() - new Date(parsed.date).getTime();
    if (!Number.isFinite(age) || age < 0 || age > CONSENT_MAX_AGE_MS) return null;
    return parsed as ConsentChoice;
  } catch {
    return null;
  }
}

/** Enregistre le choix (avec la date du jour) et prévient le reste de l'application. */
export function saveConsent(analytics: boolean): ConsentChoice {
  const choice: ConsentChoice = {
    version: CONSENT_VERSION,
    analytics,
    date: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    /* stockage indisponible (navigation privée stricte) : le choix vaut pour la visite */
  }
  window.dispatchEvent(new CustomEvent<ConsentChoice>(CONSENT_CHANGED_EVENT, { detail: choice }));
  return choice;
}

/** Rouvre le bandeau pour changer d'avis (lien « Gérer mes cookies »). */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}
