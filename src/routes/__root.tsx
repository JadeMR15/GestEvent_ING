import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/hooks/useAuth";
import { Toaster } from "@/components/ui/sonner";
import { PlavIntro } from "@/components/PlavIntro";
import { CookieBanner } from "@/components/CookieBanner";
import { DemoNotice } from "@/components/DemoNotice";
import { Capacitor } from "@capacitor/core";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-mesh px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold bg-gradient-vibrant bg-clip-text text-transparent">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page introuvable</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La page que tu cherches n'existe pas (ou plus).
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-gradient-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-glow hover:opacity-90"
          >
            Retour à l'accueil
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Le site est déjà en français : la traduction de Chrome modifie la page et fait planter React.
      { name: "google", content: "notranslate" },
      { title: "Plav' — Billetterie étudiante" },
      { name: "description", content: "Organise tes soirées étudiantes, gère les inscriptions et scanne les billets QR." },
    ],
    links: [
      { rel: "stylesheet", href: "/fonts/plav-fonts.css" },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/plav-icon.svg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <AuthProvider>
      <Outlet />
      <Toaster />
      <PlavIntro />
      {/* Consentement cookies + Google Analytics (pages vues) */}
      <CookieBanner />
      {/* Site de démonstration : tous les événements sont fictifs */}
      {!Capacitor.isNativePlatform() && <DemoNotice />}
    </AuthProvider>
  );
}
