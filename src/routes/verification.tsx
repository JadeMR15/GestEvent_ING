import { createFileRoute, Link } from "@tanstack/react-router";
import { CONTACT_EMAIL } from "@/lib/contact";
import { useAuth, type VerificationStatus } from "@/hooks/useAuth";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BadgeCheck, Clock, ShieldAlert, XCircle, Mail } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { SchoolEmailForm } from "@/components/SchoolEmailForm";
import { MySchoolBadge } from "@/components/SchoolBadge";

export const Route = createFileRoute("/verification")({
  component: () => (
    <ProtectedLayout allow={["participant", "organizer", "admin"]}>
      <VerificationPage />
    </ProtectedLayout>
  ),
  head: () => ({ meta: [{ title: "Vérifier mon compte — Plav'" }] }),
});

const STATUS_UI: Record<VerificationStatus, { label: string; icon: typeof BadgeCheck; className: string }> = {
  unverified: { label: "Compte non vérifié",   icon: ShieldAlert, className: "bg-amber-50 text-amber-800 border-amber-200" },
  pending:    { label: "Vérification en cours", icon: Clock,       className: "bg-blue-50 text-blue-800 border-blue-200" },
  review:     { label: "En attente d'un admin", icon: Clock,       className: "bg-blue-50 text-blue-800 border-blue-200" },
  verified:   { label: "Compte vérifié",        icon: BadgeCheck,  className: "bg-green-50 text-green-800 border-green-200" },
  rejected:   { label: "Vérification refusée",  icon: XCircle,     className: "bg-red-50 text-red-800 border-red-200" },
};

// Vérification uniquement par email d'école : l'envoi de justificatif (certificat de scolarité,
// carte étudiante) a été retiré. Les dossiers déjà envoyés restent traités dans /admin/verifications.
function VerificationPage() {
  const { verificationStatus, verificationNote, verificationExpiresAt, isVerified } = useAuth();

  // Vérification expirée (31 août) : traitée comme non vérifiée en attendant la tâche quotidienne.
  const status = verificationStatus === "verified" && !isVerified ? "unverified" : verificationStatus ?? "unverified";
  const ui = STATUS_UI[status];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1>Vérifier mon compte</h1>
        <p className="text-muted-foreground">
          Plav' est réservé aux étudiants. Confirme ton adresse email d'école pour accéder aux événements
          privés de ton école et en créer. La vérification est valable jusqu'au 31 août.
        </p>
      </div>

      <div className={`flex items-start gap-3 rounded-xl border p-4 ${ui.className}`}>
        <ui.icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">{ui.label}</p>
          {verificationNote && status !== "unverified" && <p className="text-sm">{verificationNote}</p>}
          {status === "verified" && (
            <div className="mt-1 space-y-1.5">
              <MySchoolBadge />
              {verificationExpiresAt && (
                <p className="text-sm">Valable jusqu'au {format(new Date(verificationExpiresAt), "d MMMM yyyy", { locale: fr })}.</p>
              )}
              <Link to="/events" className="text-sm font-medium underline">Voir les événements</Link>
            </div>
          )}
        </div>
      </div>

      {status !== "verified" && (
        <Card className="border-2 border-bordure">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Mail className="h-4 w-4" />Ton adresse email d'école</CardTitle>
            <CardDescription>
              On t'envoie un lien sur l'adresse fournie par ton école. Ton école est déduite de l'adresse.
            </CardDescription>
          </CardHeader>
          <CardContent><SchoolEmailForm /></CardContent>
        </Card>
      )}

      {status !== "verified" && (
        <p className="text-sm text-muted-foreground">
          Pas d'adresse d'école, ou ton école n'est pas reconnue ? Écris-nous à{" "}
          <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      )}
    </div>
  );
}
