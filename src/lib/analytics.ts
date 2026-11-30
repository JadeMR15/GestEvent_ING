/**
 * Mesure d'audience : Google Analytics 4 avec Consent Mode v2.
 *
 * Tout passe par ce module. Règles :
 * - pas d'ID de mesure (VITE_GA_MEASUREMENT_ID absente, ex. en local) → rien n'est chargé ;
 * - avant le consentement : aucun script Google, aucun cookie. Seule la file `dataLayer`
 *   locale existe, avec les 4 consentements à « denied » ;
 * - après « Accepter » : chargement de gtag.js et analytics_storage passe à « granted ».
 *   Les consentements publicitaires restent « denied » (Plav' ne fait pas de publicité) ;
 * - après un retrait : analytics_storage repasse à « denied », GA est coupé
 *   (window['ga-disable-<ID>']) et les cookies _ga* sont supprimés ;
 * - aucune donnée personnelle n'est envoyée (voir sanitize()).
 */

type GtagArgs = [string, ...unknown[]];
type Params = Record<string, unknown>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: GtagArgs) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

export const GA_MEASUREMENT_ID: string | undefined =
  (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || undefined;

let bootstrapped = false;
let scriptRequested = false;
let granted = false;

const isBrowser = () => typeof window !== "undefined" && typeof document !== "undefined";

/** Prépare gtag (file locale uniquement, aucune requête réseau) avec tout refusé par défaut. */
function bootstrap(): boolean {
  if (!isBrowser() || !GA_MEASUREMENT_ID) return false;
  if (bootstrapped) return true;
  window.dataLayer = window.dataLayer || [];
  // gtag doit pousser l'objet `arguments` tel quel (format attendu par gtag.js).
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  // SPA : pas de page_view automatique, on l'envoie nous-mêmes à chaque changement de route.
  window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false });
  bootstrapped = true;
  return true;
}

function loadScript() {
  if (scriptRequested || !GA_MEASUREMENT_ID) return;
  scriptRequested = true;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  document.head.appendChild(s);
}

/** Supprime les cookies Google Analytics (_ga, _ga_<ID>, _gid…) sur tous les domaines possibles. */
function deleteGaCookies() {
  const names = document.cookie
    .split(";")
    .map((c) => c.split("=")[0].trim())
    .filter(
      (n) =>
        n === "_ga" ||
        n.startsWith("_ga_") ||
        n === "_gid" ||
        n === "_gat" ||
        n.startsWith("_gat_"),
    );
  if (names.length === 0) return;
  const host = window.location.hostname;
  const parts = host.split(".");
  const domains = new Set<string>(["", host, `.${host}`]);
  for (let i = 1; i < parts.length - 1; i++) domains.add(`.${parts.slice(i).join(".")}`);
  for (const name of names) {
    for (const d of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

/** Applique le choix de l'utilisateur (au démarrage si un choix existe, puis à chaque changement). */
export function applyAnalyticsConsent(analytics: boolean) {
  if (!bootstrap() || !GA_MEASUREMENT_ID) return;
  const disableKey = `ga-disable-${GA_MEASUREMENT_ID}` as const;
  if (analytics) {
    window[disableKey] = false;
    window.gtag!("consent", "update", { analytics_storage: "granted" });
    granted = true;
    loadScript();
  } else {
    window.gtag!("consent", "update", { analytics_storage: "denied" });
    window[disableKey] = true;
    granted = false;
    deleteGaCookies();
  }
}

export function isAnalyticsActive() {
  return granted && !!GA_MEASUREMENT_ID;
}

// ── Protection des données personnelles ──────────────────────────────────────

/** Clés jamais envoyées (email, nom, téléphone…). `item_name` (nom d'un événement) reste autorisé. */
const FORBIDDEN_KEY =
  /(^|_)(e?mail|email_address|phone|phone_number|tel|telephone|full_?name|first_?name|last_?name|nom|prenom|address|adresse)$/i;
const EMAIL_LIKE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
// Numéro de téléphone : uniquement chiffres / espaces / + . - et au moins 9 chiffres
// (une date « 2026-11-30 » n'en a que 8, elle n'est pas filtrée).
const isPhoneLike = (s: string) => /^\+?[\d\s.-]+$/.test(s) && s.replace(/\D/g, "").length >= 9;

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 3) return undefined;
  if (Array.isArray(value))
    return value.map((v) => sanitize(v, depth + 1)).filter((v) => v !== undefined);
  if (value && typeof value === "object") {
    const out: Params = {};
    for (const [k, v] of Object.entries(value as Params)) {
      if (FORBIDDEN_KEY.test(k)) continue;
      const clean = sanitize(v, depth + 1);
      if (clean !== undefined) out[k] = clean;
    }
    return out;
  }
  if (typeof value === "string" && (EMAIL_LIKE.test(value) || isPhoneLike(value))) return undefined;
  return value;
}

/**
 * Chemin envoyé à GA : sans « ?… » ni « #… » (jetons de connexion, liens de confirmation)
 * et sans le jeton secret des pages bénévoles.
 */
export function safePath(pathname: string) {
  return pathname.replace(/^\/volunteer\/[^/]+/, "/volunteer/:token");
}

// ── API publique ─────────────────────────────────────────────────────────────

/** Envoie un événement GA4. Ne fait rien sans ID de mesure ou sans consentement. */
export function trackEvent(name: string, params: Params = {}) {
  if (!isAnalyticsActive()) return;
  window.gtag!("event", name, sanitize(params) as Params);
}

/** page_view manuel (appelé à chaque changement de route). */
export function trackPageView(pathname: string) {
  if (!isAnalyticsActive()) return;
  const path = safePath(pathname);
  window.gtag!("event", "page_view", {
    page_path: path,
    page_location: `${window.location.origin}${path}`,
    page_title: document.title,
  });
}

/**
 * `purchase` envoyé une seule fois par transaction, même si la page est rechargée :
 * les identifiants déjà envoyés sont gardés dans le localStorage.
 */
export function trackPurchaseOnce(transactionId: string, params: Params) {
  if (!isAnalyticsActive()) return;
  const key = "plav_ga_purchases";
  let sent: string[] = [];
  try {
    sent = JSON.parse(window.localStorage.getItem(key) ?? "[]");
  } catch {
    sent = [];
  }
  if (sent.includes(transactionId)) return;
  trackEvent("purchase", { ...params, transaction_id: transactionId });
  try {
    window.localStorage.setItem(key, JSON.stringify([...sent, transactionId].slice(-100)));
  } catch {
    /* ignoré */
  }
}

/**
 * Retour de Google / Apple : `sign_up` si le compte vient d'être créé (création et première
 * connexion à moins d'une minute d'écart), sinon `login`.
 */
export function trackOAuthSignIn(user: {
  created_at?: string;
  last_sign_in_at?: string;
  app_metadata?: { provider?: string };
}) {
  const method = user.app_metadata?.provider ?? "oauth";
  const created = user.created_at ? new Date(user.created_at).getTime() : NaN;
  const lastIn = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : NaN;
  const isNew =
    Number.isFinite(created) && Number.isFinite(lastIn) && Math.abs(lastIn - created) < 60_000;
  trackEvent(isNew ? "sign_up" : "login", { method });
}
