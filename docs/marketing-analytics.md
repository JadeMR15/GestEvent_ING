# Plav' — Marketing digital : Google Analytics 4 et consentement cookies

_Document technique, novembre 2026._

## 1. Objectif

Mesurer l'audience de Plav' et les actions clés du parcours (inscription, création d'événement, consultation, réservation, achat, scan à l'entrée), **en respectant le RGPD et les recommandations de la CNIL** :

- aucun cookie ni script de mesure avant l'accord de l'utilisateur ;
- « Tout accepter » et « Tout refuser » aussi simples l'un que l'autre ;
- un choix modifiable à tout moment, et redemandé tous les 6 mois ;
- aucune donnée personnelle (nom, email, téléphone) envoyée à Google ;
- aucune publicité ni aucun ciblage.

## 2. Architecture

```
src/lib/consent.ts              Choix de l'utilisateur (localStorage + date, validité 6 mois)
src/lib/analytics.ts            Module unique GA4 : Consent Mode v2, chargement de gtag.js,
                                trackEvent(), trackPageView(), trackPurchaseOnce(), filtrage des données personnelles
src/components/CookieBanner.tsx Bandeau (Tout accepter / Tout refuser / Personnaliser) + page_view à chaque route
src/components/ManageCookiesButton.tsx  Lien « Gérer mes cookies » (pieds de page, page Politique de cookies)
src/routes/cookies.tsx          Page « Politique de cookies » (/cookies)
src/routes/__root.tsx           Monte <CookieBanner /> une seule fois pour toute l'application
```

**Pile technique :** React 19, TanStack Router (routes par fichier) et Vite. L'ID de mesure est donc lu dans `VITE_GA_MEASUREMENT_ID`. Le même code tourne sur le site (Vercel) et dans l'app iOS (Capacitor).

### Déroulé

```
Arrivée sur le site
   │
   ├─ Choix valide (< 6 mois) dans le localStorage ?
   │     ├─ oui, accepté → applyAnalyticsConsent(true) : gtag.js chargé, page_view envoyé
   │     ├─ oui, refusé  → rien n'est chargé
   │     └─ non          → bandeau affiché, rien n'est chargé
   │
   ├─ « Tout accepter »      → consent update analytics_storage = granted
   │                          → chargement de https://www.googletagmanager.com/gtag/js
   │                          → page_view de la page en cours
   ├─ « Tout refuser »       → rien n'est chargé, choix enregistré
   └─ « Gérer mes cookies »  → bandeau rouvert, en mode « Personnaliser »
         └─ retrait de l'accord → analytics_storage = denied, window['ga-disable-<ID>'] = true,
                                  suppression des cookies _ga, _ga_<ID>, _gid, _gat
```

### Consent Mode v2

Au démarrage, quand l'ID de mesure existe, `analytics.ts` prépare `gtag` localement : une file `dataLayer`, **sans aucune requête réseau**.

```js
gtag("consent", "default", {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
});
gtag("config", "<ID>", { send_page_view: false });
```

Le script `gtag.js` n'est ajouté à la page **qu'après acceptation**. C'est le mode « basique » du Consent Mode, le plus strict : sans accord, Google ne reçoit rien, pas même de ping sans cookie. Après acceptation, seul `analytics_storage` passe à `granted`. Les trois signaux publicitaires restent `denied`, car Plav' ne fait pas de publicité.

Si `VITE_GA_MEASUREMENT_ID` est absente (en local par exemple), rien n'est préparé ni chargé : le bandeau s'affiche quand même, mais `trackEvent()` ne fait rien.

### Application monopage (SPA)

Le `page_view` automatique est désactivé (`send_page_view: false`). `CookieBanner` écoute le chemin courant du router (`useRouterState`) et envoie un `page_view` à chaque changement de route, seulement si l'accord est donné.

### Protection des données personnelles

- **`trackEvent()` filtre tous les paramètres** avant l'envoi :
  - il supprime les clés `email`, `phone`, `tel`, `full_name`, `first_name`, `last_name`, `nom`, `prenom`, `address`… ;
  - il supprime toute valeur qui ressemble à un email ou à un numéro de téléphone.
- **Les chemins envoyés ne contiennent ni `?…` ni `#…`**, donc ni jetons de connexion ni liens de confirmation. Le jeton secret des pages bénévoles est masqué : `/volunteer/:token`.
- **Seuls des identifiants techniques sont envoyés** : `event_id`, `transaction_id` = identifiant d'inscription, nom de l'événement (`item_name`), prix et types. Jamais l'identité de l'utilisateur.

### Consentement

| Élément | Valeur |
|---|---|
| Clé localStorage | `plav_cookie_consent` |
| Contenu | `{ "version": 1, "analytics": true/false, "date": "2026-11-30T…Z" }` |
| Validité | 6 mois (182 jours), puis le bandeau réapparaît |
| Catégories | Nécessaires (toujours actifs), Mesure d'audience (au choix) |

## 3. Événements suivis

Les noms recommandés par GA4 sont utilisés quand ils existent. `currency` vaut toujours `EUR`.

| Événement | Quand | Fichier | Paramètres |
|---|---|---|---|
| `page_view` | À chaque changement de page | `CookieBanner.tsx` | `page_path`, `page_location`, `page_title` |
| `sign_up` | Création de compte (email) | `register.tsx`, `register-school.tsx` | `method: "email"`, `account_type`: `participant` / `organizer` / `school_admin` |
| `sign_up` | Premier retour de Google / Apple | `auth.callback.tsx`, `csr-entry.tsx` (iOS) | `method`: `google` / `apple` |
| `login` | Connexion réussie | `login.tsx`, `auth.callback.tsx`, `csr-entry.tsx` | `method`: `email` / `google` / `apple` |
| `create_event` | Événement créé par un organisateur | `events.new.tsx` | `event_id`, `event_status` (`draft` / `published` / `private`), `price_type` (`free` / `paid`), `ticket_types` (nombre de tarifs) |
| `view_item` | Page d'un événement affichée (connecté ou non) | `events.$eventId.tsx` | `currency`, `value`, `items[{ item_id, item_name, price, quantity }]` |
| `begin_checkout` | Clic sur réserver / acheter (panier ouvert) | `events.$eventId.tsx` | `currency`, `value`, `items[{ item_id, item_name, item_variant (tarif), price, quantity }]` |
| `purchase` | Commande confirmée | `events.$eventId.tsx` | `transaction_id`, `currency`, `value`, `items[…]` |
| `ticket_scan` | QR code validé à l'entrée | `scanner.tsx`, `volunteer.$token.tsx` | `scanner`: `organizer` / `volunteer`, `mode`: `online` / `offline`, `event_id` (organisateur en ligne) |

### Cas de `purchase`

- **Paiement fictif.** Le paiement est **fictif** pour l'instant : Stripe est affiché, mais pas encore branché. `purchase` est donc envoyé à la confirmation de la commande (`confirmPayment`). Le jour où Stripe sera intégré, il suffira de déplacer l'appel `trackPurchaseOnce()` sur la page de retour de Stripe.
- **Envoi unique.** `trackPurchaseOnce()` garde les `transaction_id` déjà envoyés dans le `localStorage` (clé `plav_ga_purchases`, 100 derniers). Une commande n'est donc jamais comptée deux fois, même si la page est rechargée.
- **Montant et quantité.** `value` est la somme des billets réellement confirmés : le billet de l'acheteur et ceux de ses amis.

### Conversions (« événements clés »)

Dans GA4, `purchase`, `sign_up` et `create_event` sont à marquer comme **événements clés**, voir la section 5.

## 4. Tester

### En local
1. Ajouter dans `.env` : `VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX` (l'ID de la propriété de test).
2. `npm run dev`, puis ouvrir le site **en navigation privée**, pour repartir sans choix enregistré.
3. **Avant de cliquer** : DevTools → Application → Cookies, aucun `_ga`. Onglet Réseau, aucune requête vers `googletagmanager.com` ni `google-analytics.com`.
4. **« Tout accepter »** : `gtag/js?id=G-…` se charge, puis les cookies `_ga` et `_ga_<ID>` apparaissent.
5. **« Gérer mes cookies »** (pied de page), décocher « Mesure d'audience », puis « Enregistrer mes choix » : les cookies `_ga*` disparaissent et plus aucune requête `collect` ne part.
6. **Pour revoir le bandeau** : supprimer la clé `plav_cookie_consent` du localStorage.

### GA4 DebugView
1. Installer l'extension **Google Analytics Debugger** (Chrome), ou utiliser **Tag Assistant** (https://tagassistant.google.com) en mode « Preview » sur l'URL du site.
2. Dans GA4 : Admin → **DebugView**.
3. Faire le parcours suivant :
   - accepter les cookies ;
   - ouvrir un événement (`view_item`) ;
   - réserver (`begin_checkout`, puis `purchase`) ;
   - se déconnecter, se reconnecter (`login`) ;
   - créer un événement avec un compte asso (`create_event`) ;
   - scanner un billet (`ticket_scan`).
4. Vérifier chaque événement et ses paramètres. **Aucun nom ni email ne doit apparaître.**

### Rapports
Les rapports « Temps réel » s'affichent en quelques secondes. Les rapports standards prennent 24 à 48 h.

## 5. Étapes manuelles (hors code)

1. **Créer la propriété GA4** : analytics.google.com → Admin → Créer une propriété « Plav' ». Fuseau Europe/Paris, devise EUR. Puis un **flux de données Web** (URL du site), et noter l'**ID de mesure** `G-XXXXXXXXXX`.
2. **Régler la propriété** (Admin → Collecte et conservation des données) :
   - conservation des données : **14 mois** maximum ;
   - **désactiver** « Signaux Google » et la personnalisation publicitaire ;
   - flux Web → Mesure améliorée : la laisser active ou non, mais les `page_view` viennent déjà du code.
3. **Vercel** : Project → Settings → Environment Variables → `VITE_GA_MEASUREMENT_ID = G-XXXXXXXXXX` (Production et Preview), puis **redéployer**. La variable est lue au moment du build.
4. **Événements clés** : GA4 → Admin → Événements → marquer `purchase`, `sign_up` et `create_event` comme **événements clés**. Ils n'apparaissent dans la liste qu'après leur premier envoi.
5. **App iOS** : relancer `npm run ios:sync` avec la variable dans `.env` pour que l'app embarque l'ID.
6. **Documents légaux** : la page `/cookies` et la section Cookies de `/confidentialite` sont à jour. Ajouter Google Analytics au registre des traitements, comme traitement fondé sur le consentement.

## 6. Limites connues

- **App iOS.** L'app tourne sur une origine `capacitor://`. Google Analytics y fonctionne moins bien que sur le web : les cookies peuvent ne pas être conservés d'une session à l'autre. Pour une mesure fiable dans l'app, il faudrait à terme Firebase Analytics.
- **Recharger après un retrait d'accord.** Si l'utilisateur retire son accord, `gtag.js` reste chargé jusqu'au prochain rechargement, mais il est coupé (`ga-disable-<ID>`) et ne dépose plus de cookie.
- **`sign_up` avec confirmation d'email.** Il est compté au moment de la création du compte, avant le clic sur le lien de confirmation.
- **`sign_up` / `login` avec Google ou Apple.** On les distingue par l'écart entre la création du compte et la première connexion (moins d'une minute = `sign_up`).
