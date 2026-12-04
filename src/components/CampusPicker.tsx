import { Check, MapPin } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Campus } from "@/lib/schools";

/** Choix d'un seul campus (étudiant). */
export function CampusSelect({ campuses, value, onChange, placeholder = "Choisir mon campus" }: {
  campuses: Campus[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {campuses.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Choix d'un ou plusieurs campus (association). */
export function CampusMultiPicker({ campuses, value, onChange, disabled }: {
  campuses: Campus[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  }
  return (
    <div className="flex flex-wrap gap-2">
      {campuses.map((c) => {
        const selected = value.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            onClick={() => toggle(c.id)}
            className={`tap inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
              selected ? "border-primary bg-secondary text-primary" : "bg-card text-foreground hover:bg-muted"
            }`}
          >
            {selected ? <Check className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5 text-muted-foreground" />}
            {c.name}
          </button>
        );
      })}
    </div>
  );
}
