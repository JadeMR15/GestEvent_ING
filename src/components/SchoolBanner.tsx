import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageCropDialog } from "@/components/ImageCropDialog";
import { supabase } from "@/integrations/supabase/client";
import { db, schoolErrorMessage } from "@/lib/schools";
import { imageExt } from "@/lib/image-encode";

const BANNER_BUCKET = "school-banners";
const BANNER_ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

function bannerUrl(path: string | null): string | null {
  return path ? supabase.storage.from(BANNER_BUCKET).getPublicUrl(path).data.publicUrl : null;
}

/**
 * Bannière de l'école, à droite de l'en-tête de l'Espace école : nette à droite,
 * elle se fond progressivement vers la gauche jusqu'au nom.
 * Lue à part (et sans bloquer l'en-tête) tant que la colonne banner_path n'existe pas partout.
 */
export function SchoolBanner({ schoolId, editable }: { schoolId: string; editable: boolean }) {
  const [path, setPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    db.from("schools").select("banner_path").eq("id", schoolId).maybeSingle()
      .then(({ data }: { data: { banner_path: string | null } | null }) => setPath(data?.banner_path ?? null));
  }, [schoolId]);

  async function save(blob: Blob | null) {
    setFile(null);
    setBusy(true);
    let newPath: string | null = null;
    try {
      if (blob) {
        newPath = `${schoolId}/banner-${Date.now()}.${imageExt(blob)}`;
        const { error } = await supabase.storage.from(BANNER_BUCKET).upload(newPath, blob, { contentType: blob.type });
        if (error) throw new Error("Envoi de la bannière impossible.");
      }
      const { error } = await db.rpc("set_school_banner", { _school_id: schoolId, _path: newPath });
      if (error) {
        if (newPath) await supabase.storage.from(BANNER_BUCKET).remove([newPath]);
        throw new Error(schoolErrorMessage(error.message));
      }
      if (path) await supabase.storage.from(BANNER_BUCKET).remove([path]);
      setPath(newPath);
      toast.success(blob ? "Bannière mise à jour." : "Bannière retirée.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  const src = bannerUrl(path);

  return (
    <>
      {src && (
        <div aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 left-[15%] md:left-[22%]
            [mask-image:var(--fondu-banniere)] [-webkit-mask-image:var(--fondu-banniere)]"
          // Fondu long et adouci : opaque seulement sur le dernier quart, puis s'efface progressivement.
          style={{ "--fondu-banniere": "linear-gradient(to left, black 0%, rgba(0,0,0,.85) 12%, rgba(0,0,0,.6) 30%, rgba(0,0,0,.35) 48%, rgba(0,0,0,.16) 65%, rgba(0,0,0,.05) 82%, transparent 100%)" } as CSSProperties}>
          <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
        </div>
      )}

      {editable && (
        <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 md:bottom-4 md:right-4">
          <Button type="button" size="sm" variant={src ? "outlineLight" : "outline"} disabled={busy}
            onClick={() => input.current?.click()}
            className={src ? "bg-bordeaux-900/40 backdrop-blur" : "bg-blanc/80 backdrop-blur"}>
            {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
            <span className="max-sm:sr-only">{src ? "Changer la bannière" : "Ajouter une bannière"}</span>
          </Button>
          {src && (
            <Button type="button" size="icon" variant="outlineLight" disabled={busy} onClick={() => save(null)}
              className="h-8 w-8 bg-bordeaux-900/40 backdrop-blur" aria-label="Retirer la bannière">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <input ref={input} type="file" accept={BANNER_ACCEPTED.join(",")} className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              if (!BANNER_ACCEPTED.includes(f.type)) { toast.error("Formats acceptés : JPG, PNG ou WebP."); return; }
              if (f.size > 20 * 1024 * 1024) { toast.error("Image trop lourde (20 Mo maximum)."); return; }
              setFile(f);
            }} />
        </div>
      )}

      <ImageCropDialog file={file} aspect={3} outputWidth={1600} title="Recadrer la bannière"
        onCancel={() => setFile(null)} onConfirm={(blob) => save(blob)} />
    </>
  );
}
