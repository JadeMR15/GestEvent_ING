import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ProtectedLayout } from "@/components/ProtectedLayout";
import { SchoolAdminShell } from "@/components/SchoolAdminShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { db, fetchSchoolCampuses, parseDomains, schoolErrorMessage, type Campus, type School } from "@/lib/schools";

export const Route = createFileRoute("/school-admin/settings")({
  component: () => (
    <ProtectedLayout allow={["school_admin", "admin"]}>
      <SchoolAdminShell title="Réglages" subtitle="Identité de l'école et rattachement automatique des comptes.">
        {(school, refresh) => (
          <div className="space-y-6">
            <SchoolSettings key={school.id} school={school} onSaved={refresh} />
            <SchoolCampuses key={`campus-${school.id}`} schoolId={school.id} />
          </div>
        )}
      </SchoolAdminShell>
    </ProtectedLayout>
  ),
  head: () => ({ meta: [{ title: "Réglages de l'école — Plav'" }] }),
});

function SchoolSettings({ school, onSaved }: { school: School; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(school.name);
  const [domains, setDomains] = useState(school.email_domains.join(", "));
  const [saving, setSaving] = useState(false);

  async function save() {
    const parsed = parseDomains(domains);
    if (parsed.error) { toast.error(parsed.error); return; }
    if (name.trim().length < 2) { toast.error("Nom trop court."); return; }
    setSaving(true);
    const { error } = await db.from("schools").update({ name: name.trim(), email_domains: parsed.domains }).eq("id", school.id);
    setSaving(false);
    if (error) { toast.error(schoolErrorMessage(error.message)); return; }
    toast.success("École mise à jour.");
    onSaved();
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="text-lg">Informations de l'école</CardTitle>
        <CardDescription>Le nom apparaît sur les événements et les profils des membres.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="schoolName">Nom de l'école</Label>
          <Input id="schoolName" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="schoolDomains">Domaines email</Label>
          <Input id="schoolDomains" value={domains} onChange={(e) => setDomains(e.target.value)} placeholder="ecole.fr, etu.ecole.fr" />
          <p className="text-xs text-muted-foreground">
            Les comptes dont l'email est sur un de ces domaines sont rattachés automatiquement à l'école. Séparez-les par des virgules.
          </p>
        </div>
        <Button onClick={save} disabled={saving}>
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Enregistrer
        </Button>
      </CardContent>
    </Card>
  );
}

/** Campus de l'école : les étudiants et les associations s'y rattachent. */
function SchoolCampuses({ schoolId }: { schoolId: string }) {
  const [campuses, setCampuses] = useState<Campus[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const list = await fetchSchoolCampuses(schoolId);
    setCampuses(list);
    setNames(Object.fromEntries(list.map((c) => [c.id, c.name])));
  }
  useEffect(() => { load(); }, [schoolId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add() {
    const name = newName.trim();
    if (!name) { toast.error("Indique le nom du campus."); return; }
    setBusy("new");
    const position = (campuses ?? []).reduce((m, c) => Math.max(m, c.position + 1), 0);
    const { error } = await db.from("school_campuses").insert({ school_id: schoolId, name, position });
    setBusy(null);
    if (error) { toast.error(schoolErrorMessage(error.message)); return; }
    setNewName("");
    toast.success("Campus ajouté.");
    load();
  }

  async function rename(c: Campus) {
    const name = (names[c.id] ?? "").trim();
    if (!name || name === c.name) return;
    setBusy(c.id);
    const { error } = await db.from("school_campuses").update({ name }).eq("id", c.id);
    setBusy(null);
    if (error) { toast.error(schoolErrorMessage(error.message)); setNames((n) => ({ ...n, [c.id]: c.name })); return; }
    toast.success("Campus renommé.");
    load();
  }

  async function remove(c: Campus) {
    if (!confirm(`Supprimer le campus « ${c.name} » ? Les étudiants et associations de ce campus devront en choisir un autre.`)) return;
    setBusy(c.id);
    const { error } = await db.from("school_campuses").delete().eq("id", c.id);
    setBusy(null);
    if (error) { toast.error(schoolErrorMessage(error.message)); return; }
    toast.success("Campus supprimé.");
    load();
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="text-lg">Campus</CardTitle>
        <CardDescription>
          {campuses
            ? `${campuses.length} campus. Les étudiants choisissent le leur, les associations un ou plusieurs.`
            : "Les étudiants choisissent le leur, les associations un ou plusieurs."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {campuses === null ? (
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        ) : (
          <>
            {campuses.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun campus déclaré pour l'instant.</p>
            )}
            {campuses.map((c) => (
              <div key={c.id} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    aria-label={`Nom du campus ${c.name}`}
                    className="pl-9"
                    maxLength={80}
                    value={names[c.id] ?? ""}
                    onChange={(e) => setNames((n) => ({ ...n, [c.id]: e.target.value }))}
                    onBlur={() => rename(c)}
                    onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                    disabled={busy === c.id}
                  />
                </div>
                <Button variant="ghost" size="icon" aria-label={`Supprimer le campus ${c.name}`} onClick={() => remove(c)} disabled={busy === c.id}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-1">
              <Input
                placeholder="Nouveau campus (ex. Lyon)"
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") add(); }}
              />
              <Button variant="outline" onClick={add} disabled={busy === "new"}>
                {busy === "new" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}Ajouter
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
