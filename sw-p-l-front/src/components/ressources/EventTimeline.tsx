"use client";

import { useState, useTransition } from "react";
import { Paperclip, Plus, Trash2, X } from "lucide-react";
import { Card, CardHeader, Input, Select, Button, IconButton, Field } from "@/components/ui";
import { createCollaboratorEvent, deleteCollaboratorEvent } from "@/lib/actions";
import { RH_EVENT_TYPES, RH_EVENT_TYPE_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/format";

interface EventRow {
  id: string;
  type: string;
  date: string;
  note: string;
  documentUrl: string | null;
}

export default function EventTimeline({
  collaboratorId,
  category,
  events,
  title,
  addLabel,
}: {
  collaboratorId: string;
  category: "RH" | "SUIVI_MISSION";
  events: EventRow[];
  title: string;
  addLabel: string;
}) {
  const [showForm, setShowForm] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Card padded={false}>
      <CardHeader
        bordered
        title={title}
        description={`${events.length} entrée(s)`}
        action={
          <Button size="sm" variant={showForm ? "subtle" : "ghost"} onClick={() => setShowForm((s) => !s)}>
            {showForm ? <X size={14} /> : <Plus size={14} />}
            {showForm ? "Annuler" : addLabel}
          </Button>
        }
      />

      {showForm && (
        <form
          action={(fd) => startTransition(() => createCollaboratorEvent(fd).then(() => setShowForm(false)))}
          className="p-5 bg-ink-900 border-b border-ink-600 space-y-3 animate-fade-in-up"
        >
          <input type="hidden" name="collaboratorId" value={collaboratorId} />
          <input type="hidden" name="category" value={category} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {category === "RH" ? (
              <Field label="Type d'événement">
                <Select name="type" defaultValue={RH_EVENT_TYPES[0]}>
                  {RH_EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>{RH_EVENT_TYPE_LABEL[t]}</option>
                  ))}
                </Select>
              </Field>
            ) : (
              <input type="hidden" name="type" value="SUIVI" />
            )}
            <Field label="Date">
              <Input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
            </Field>
          </div>
          <Field label={category === "RH" ? "Note" : "Action / observation"}>
            <Input
              name="note"
              required
              placeholder={category === "RH" ? "Détail de l'événement…" : "Ce qui a été dit/décidé pendant le point…"}
            />
          </Field>
          <Field label="Lien du document" hint="optionnel">
            <Input name="documentUrl" placeholder="https://…" />
          </Field>
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Enregistrement…" : "Ajouter"}
          </Button>
        </form>
      )}

      <div className="p-5">
        {events.length === 0 ? (
          <p className="text-13 text-mist-400">Aucun événement pour le moment.</p>
        ) : (
          <ol className="relative pl-6">
            {/* Le filet vertical s'arrête au dernier point plutôt que de courir
                jusqu'au bord de la carte. */}
            <span className="absolute left-[5px] top-2 bottom-2 w-px bg-ink-600" aria-hidden />
            {events.map((ev) => (
              <li key={ev.id} className="relative pb-5 last:pb-0 group">
                <span className="absolute -left-6 top-1.5 h-[11px] w-[11px] rounded-full bg-ink-800 ring-2 ring-signal-500" aria-hidden />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-13 font-medium text-mist-50">
                      {category === "RH" ? RH_EVENT_TYPE_LABEL[ev.type] ?? ev.type : "Point de suivi"}
                    </p>
                    <p className="text-13 text-mist-300 mt-0.5 leading-relaxed">{ev.note}</p>
                    {ev.documentUrl && (
                      <a
                        href={ev.documentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 mt-2 text-xs font-medium bg-ink-700 text-mist-200 px-2 py-1 rounded-md hover:bg-ink-600 transition-colors"
                      >
                        <Paperclip size={11} /> Document
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-xs text-mist-400 tabular">{formatDate(ev.date)}</span>
                    <IconButton
                      label="Supprimer l'événement"
                      onClick={() => startTransition(() => deleteCollaboratorEvent(ev.id, collaboratorId))}
                      className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-negative-400"
                    >
                      <Trash2 size={13} />
                    </IconButton>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}
