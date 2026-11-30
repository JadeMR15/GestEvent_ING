import { openCookieSettings } from "@/lib/consent";
import { cn } from "@/lib/utils";

/** Lien « Gérer mes cookies » : rouvre le bandeau pour changer d'avis. */
export function ManageCookiesButton({
  className,
  label = "Gérer mes cookies",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className={cn("text-left transition-colors", className)}
    >
      {label}
    </button>
  );
}
