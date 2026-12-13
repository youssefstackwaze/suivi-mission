"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Search, Trash2, UserPlus, X, EyeOff, Eye, Pencil } from "lucide-react";
import { Card, Input, Select, Button, Badge, Field, IconButton } from "../ui";
import {
  createCollaborator,
  renameCollaborator,
  setCollaboratorActive,
  deleteCollaborator,
  saveCollaboratorMonth,
  type ContractPayload,
} from "@/lib/actions";
import { formatEUR } from "@/lib/format";
import { useCompanySlug } from "@/lib/use-company-slug";
import ClientCombobox, { type ClientOption } from "./ClientCombobox";

type Collaborator = { id: string; name: string; active: boolean; _count?: { contracts: number } };
type MissionDraft = { id: string; client: string; tjm: number; jours: number; plafondAnnuel: number | null };
type ContractDraft = { id: string; type: "CDI" | "PORTAGE" | "STT"; salaireNet: number;cjm:number ;chargeSociale: number; missions: MissionDraft[] };

let uid = 0;
function nid() {
  uid += 1;
  return `n${Date.now()}${uid}`;
}

function contractsFromServer(rawContracts: any[], collaboratorId: string): ContractDraft[] {
  return rawContracts
    .filter((c) => c.collaboratorId === collaboratorId)
    .map((c) => ({
      id: c.id,
      type: c.type,
      salaireNet: c.salaireNet,
      chargeSociale: c.chargeSociale,
      cjm:c.cjm,
      missions: c.missions.map((m: any) => ({ id: m.id, client: m.client, tjm: m.tjm, jours: m.jours, plafondAnnuel: m.plafondAnnuel })),
    }));
}

/** Bouton d'ajout en pointillés — signale une zone extensible, pas une action forte. */
function AddButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-13 font-medium text-signal-300 border border-dashed border-ink-500 rounded-lg px-2.5 py-1.5 hover:bg-signal-500/8 hover:border-signal-500/50 transition-colors focus-visible:outline-none focus-visible:shadow-focus"
    >
      <Plus size={13} /> {children}
    </button>
  );
}

export default function ProductionSection({ month, collaborators, contracts, clients = [], canManageCollaborators = false }: { month: string; collaborators: Collaborator[]; contracts: any[]; clients?: ClientOption[]; canManageCollaborators?: boolean }) {
  const [query, setQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  // Sans cette bascule, désactiver un collaborateur le ferait disparaître
  // définitivement : plus aucun écran ne permettrait de le réactiver.
  const [showInactive, setShowInactive] = useState(false);
  const [pending, startTransition] = useTransition();

  const visible = collaborators
    .filter((c) => c.active || showInactive)
    .filter((c) => c.name.toLowerCase().includes(query.toLowerCase()));
  const inactiveCount = collaborators.filter((c) => !c.active).length;

  return (
    <div className="space-y-4">
      <p className="text-13 text-mist-400 leading-relaxed max-w-3xl">
        Un collaborateur peut cumuler plusieurs missions (clients différents) et, plus rarement, deux contrats
        (ex. CDI + sous-traitance) — chaque contrat n'a qu'un seul salaire. Le CA se calcule automatiquement : TJM ×
        jours, sommé sur toutes les missions.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[14rem] max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-mist-400 pointer-events-none" />
          <Input placeholder="Filtrer les collaborateurs…" className="pl-9" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {inactiveCount > 0 && (
          <label className="inline-flex items-center gap-2 text-13 text-mist-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="w-4 h-4 rounded accent-signal-500 cursor-pointer"
            />
            Afficher les inactifs ({inactiveCount})
          </label>
        )}
        <Button variant={showAddForm ? "subtle" : "ghost"} onClick={() => setShowAddForm((s) => !s)}>
          {showAddForm ? <X size={15} /> : <UserPlus size={15} />}
          {showAddForm ? "Annuler" : "Nouveau collaborateur"}
        </Button>
      </div>

      {showAddForm && (
        <Card className="animate-fade-in-up">
          <form action={(fd) => startTransition(() => createCollaborator(fd).then(() => setShowAddForm(false)))} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[13rem]">
              <Field label="Nom du collaborateur">
                <Input name="name" required placeholder="Ex : Camille Durand" />
              </Field>
            </div>
            <Button type="submit" disabled={pending}><Plus size={15} /> Ajouter</Button>
          </form>
        </Card>
      )}

      <div className="space-y-3">
        {visible.map((c) => (
          <CollaboratorProductionCard
            key={c.id}
            collaboratorId={c.id}
            name={c.name}
            active={c.active}
            contractCount={c._count?.contracts ?? 0}
            month={month}
            initialContracts={contractsFromServer(contracts, c.id)}
            clients={clients}
            canManage={canManageCollaborators}
          />
        ))}
        {visible.length === 0 && (
          <p className="text-sm text-mist-400 py-10 text-center border border-dashed border-ink-600 rounded-xl2 bg-ink-900">
            Aucun collaborateur ne correspond à ta recherche.
          </p>
        )}
      </div>
    </div>
  );
}

function CollaboratorProductionCard({
  collaboratorId,
  name,
  active,
  contractCount,
  month,
  initialContracts,
  clients,
  canManage,
}: {
  collaboratorId: string;
  name: string;
  active: boolean;
  contractCount: number;
  month: string;
  initialContracts: ContractDraft[];
  clients: ClientOption[];
  canManage: boolean;
}) {
  const companySlug = useCompanySlug();
  const [contracts, setContracts] = useState<ContractDraft[]>(initialContracts.length ? initialContracts : []);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Les actions lèvent — suppression refusée, nom vide. Sans ce catch le refus
  // resterait invisible et l'utilisateur croirait l'opération faite.
  const run = (fn: () => Promise<unknown>) =>
    startTransition(() => {
      setError(null);
      fn().catch((e: Error) => setError(e?.message || "Opération refusée."));
    });

  function contractCa(k: ContractDraft) {
    return k.missions.reduce((a, m) => a + (m.tjm || 0) * (m.jours || 0), 0);
  }
  const totalCa = contracts.reduce((a, k) => a + contractCa(k), 0);
  const totalCout = contracts.reduce((a, k) => a + (k.salaireNet || 0) + (k.chargeSociale || 0), 0);
  const marge = totalCa - totalCout;

  function mutate(fn: (draft: ContractDraft[]) => ContractDraft[]) {
    setContracts((prev) => fn(prev));
    setSaved(false);
  }
  function addContract() {
    mutate((prev) => [...prev, { id: nid(), type: "PORTAGE", salaireNet: 0,cjm:0 ,chargeSociale: 0, missions: [{ id: nid(), client: "", tjm: 0, jours: 0, plafondAnnuel: null }] }]);
  }
  function removeContract(kId: string) {
    mutate((prev) => prev.filter((k) => k.id !== kId));
  }
  function updateContract(kId: string, patch: Partial<ContractDraft>) {
    mutate((prev) => prev.map((k) => (k.id === kId ? { ...k, ...patch } : k)));
  }
  function addMission(kId: string) {
    mutate((prev) => prev.map((k) => (k.id === kId ? { ...k, missions: [...k.missions, { id: nid(), client: "", tjm: 0, jours: 0, plafondAnnuel: null }] } : k)));
  }
  function removeMission(kId: string, mId: string) {
    mutate((prev) => prev.map((k) => (k.id === kId ? { ...k, missions: k.missions.filter((m) => m.id !== mId) } : k)));
  }
  function updateMission(kId: string, mId: string, patch: Partial<MissionDraft>) {
    mutate((prev) => prev.map((k) => (k.id === kId ? { ...k, missions: k.missions.map((m) => (m.id === mId ? { ...m, ...patch } : m)) } : k)));
  }


  function isDeclaredClient(client: string) {
    return clients.some((c) => c.name.trim().toLowerCase() === client.trim().toLowerCase());
  }

  function save() {
    const payload: ContractPayload[] = contracts.map((k) => ({
      type: k.type,
      salaireNet: Number(k.salaireNet) || 0,
      chargeSociale: Number(k.chargeSociale) || 0,
      provisionConges: (Number(k.salaireNet) || 0) * 0.1,
      provisionRtt: (Number(k.salaireNet) || 0) * 0.03,
      cjm:(Number(k.cjm) || 0),
      missions: k.missions
        .filter((m) => m.client.trim() !== "")
        .map((m) => ({ client: m.client, tjm: Number(m.tjm) || 0, jours: Number(m.jours) || 0, plafondAnnuel: m.plafondAnnuel ? Number(m.plafondAnnuel) : null })),
    }));

    startTransition(() => saveCollaboratorMonth(collaboratorId, month, payload).then(() => setSaved(true)));
  }

  return (
    <Card padded={false} className={saved ? undefined : "border-warn-500/50"}>
      {/* En-tête : identité à gauche, lecture de performance à droite. */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 border-b border-ink-600 bg-ink-900 rounded-t-xl2">
        <div className="flex items-center gap-2.5 min-w-0">
          {editingName ? (
            // Champ non contrôlé enregistré au blur, comme le plafond des
            // clients : on n'écrit pas à chaque frappe.
            <Input
              autoFocus
              defaultValue={name}
              disabled={pending}
              className="h-8 max-w-[16rem]"
              aria-label="Nom du collaborateur"
              onBlur={(e) => {
                const next = e.target.value.trim();
                setEditingName(false);
                if (next && next !== name) run(() => renameCollaborator(collaboratorId, next));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") setEditingName(false);
              }}
            />
          ) : (
            <>
              <Link
                href={`/${companySlug}/ressources/${collaboratorId}?month=${month}&from=saisie`}
                className="font-medium text-mist-50 truncate hover:text-signal-400 transition-colors"
              >
                {name}
              </Link>
              <IconButton label="Renommer" onClick={() => setEditingName(true)} className="hover:text-signal-400">
                <Pencil size={13} />
              </IconButton>
            </>
          )}
          {!active && <Badge tone="neutral">Inactif</Badge>}
          {!saved && <Badge tone="warn">Non enregistré</Badge>}
        </div>
        <div className="flex items-center gap-5 text-13">
          <span className="text-mist-400">
            CA <b className="ml-1 text-mist-50 font-mono tabular font-semibold">{formatEUR(totalCa)}</b>
          </span>
          <span className="text-mist-400">
            Coût <b className="ml-1 text-mist-50 font-mono tabular font-semibold">{formatEUR(totalCout)}</b>
          </span>
          <span className="text-mist-400">
            Marge{" "}
            <b className={`ml-1 font-mono tabular font-semibold ${marge >= 0 ? "text-positive-400" : "text-negative-400"}`}>
              {formatEUR(marge)}
            </b>
          </span>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {contracts.map((k) => (
          <div key={k.id} className="bg-ink-900 border border-ink-600 rounded-lg p-4">
            <div className="flex flex-wrap items-end gap-3 mb-4">
              <div className="w-44">
                <Field label="Type de contrat">
                  <Select value={k.type} onChange={(e) => updateContract(k.id, { type: e.target.value as any })}>
                    <option value="CDI">Interne (CDI)</option>
                    <option value="PORTAGE">Portage</option>
                    <option value="STT">STT</option>
                  </Select>
                </Field>
              </div>
              {k.type!=="STT" && <div className="flex-1 min-w-[8rem]">
                <Field label="Salaire net">
                  <Input type="number" value={k.salaireNet} onChange={(e) => updateContract(k.id, { salaireNet: Number(e.target.value) })} />
                </Field>
              </div>}
             {k.type!=="STT" && <div className="flex-1 min-w-[8rem]">
                <Field label="Charges sociales">
                  <Input type="number" value={k.chargeSociale} onChange={(e) => updateContract(k.id, { chargeSociale: Number(e.target.value) })} />
                </Field>
              </div>}
              {k.type==="STT" && <div className="flex-1 min-w-[8rem]">
                <Field label="CJM">
                  <Input type="number" value={k.cjm} onChange={(e) => updateContract(k.id, { cjm: Number(e.target.value) })} />
                </Field>
              </div>}

              <div className="w-28">
                <p className="text-13 font-medium text-mist-300 mb-1.5">Coût total</p>
                <p className="h-9 flex items-center text-sm font-mono tabular text-mist-50">
                  {k.type!=="STT"
                    ? formatEUR((Number(k.salaireNet) || 0) + (Number(k.chargeSociale) || 0))
                    : formatEUR(Number(k.cjm||0))}
                </p>
              </div>
              <IconButton
                label="Supprimer ce contrat"
                onClick={() => removeContract(k.id)}
                className="hover:text-negative-400 mb-0.5"
              >
                <X size={16} />
              </IconButton>
            </div>

            <table className="w-full text-sm mb-3">
              <thead>
                <tr className="text-left text-xs font-medium uppercase tracking-[0.04em] text-mist-400">
                  <th className="pb-2 font-medium">Client / mission</th>
                  <th className="pb-2 font-medium w-24">TJM</th>
                  <th className="pb-2 font-medium w-24">Jours</th>
                  <th className="pb-2 font-medium w-28">Plafond annuel</th>
                  <th className="pb-2 font-medium w-28 text-right">CA</th>
                  <th className="w-9"></th>
                </tr>
              </thead>
              <tbody>
                {k.missions.map((m) => (
                  <tr key={m.id}>
                    <td className="py-1 pr-2 min-w-[13rem]">
                      <ClientCombobox
                        value={m.client}
                        options={clients}
                        onChange={(name, matched) =>
                          updateMission(k.id, m.id, matched ? { client: name, plafondAnnuel: matched.plafondAnnuel } : { client: name })
                        }
                      />
                    </td>
                    <td className="py-1 pr-2"><Input type="number" value={m.tjm} onChange={(e) => updateMission(k.id, m.id, { tjm: Number(e.target.value) })} /></td>
                    <td className="py-1 pr-2"><Input type="number" value={m.jours} onChange={(e) => updateMission(k.id, m.id, { jours: Number(e.target.value) })} /></td>
                    <td className="py-1 pr-2">
                      <Input
                        type="number"
                        placeholder={isDeclaredClient(m.client) ? "aucun" : "ex. 210"}
                        title={isDeclaredClient(m.client) ? "Repris de Paramètres → Clients. Modifiable pour cette mission." : undefined}
                        value={m.plafondAnnuel ?? ""}
                        onChange={(e) => updateMission(k.id, m.id, { plafondAnnuel: e.target.value ? Number(e.target.value) : null })}
                      />
                    </td>
                    <td className="py-1 pr-2 text-right font-mono tabular text-mist-50">{formatEUR((m.tjm || 0) * (m.jours || 0))}</td>
                    <td className="py-1 text-right">
                      <IconButton label="Supprimer cette mission" onClick={() => removeMission(k.id, m.id)} className="hover:text-negative-400">
                        <Trash2 size={13} />
                      </IconButton>
                    </td>
                  </tr>
                ))}
                {k.missions.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-3 text-13 text-mist-400">Aucune mission — ce contrat est en interco.</td>
                  </tr>
                )}
              </tbody>
            </table>
            <AddButton onClick={() => addMission(k.id)}>Ajouter une mission</AddButton>
          </div>
        ))}

        {contracts.length === 0 && (
          <p className="text-13 text-mist-400 py-2">Aucun contrat saisi pour ce mois.</p>
        )}
      </div>

      {error && (
        <p className="text-13 text-negative-400 bg-negative-500/10 border-t border-negative-500/25 px-5 py-2.5">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-ink-600 bg-ink-900 rounded-b-xl2">
        <AddButton onClick={addContract}>Ajouter un second contrat (ex. CDI + portage)</AddButton>

        <div className="flex items-center gap-2">
          {canManage && (active ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run(() => setCollaboratorActive(collaboratorId, false))}
            >
              <EyeOff size={14} /> Désactiver
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run(() => setCollaboratorActive(collaboratorId, true))}
            >
              <Eye size={14} /> Réactiver
            </Button>
          ))}

          {/* La suppression n'est proposée que sans historique : au-delà, elle
              effacerait des contrats et réécrirait les P&L passés. */}
          {canManage && contractCount === 0 && (
            <Button
              size="sm"
              variant="danger"
              disabled={pending}
              onClick={() => run(() => deleteCollaborator(collaboratorId))}
            >
              <Trash2 size={14} /> Supprimer
            </Button>
          )}

          <Button size="sm" onClick={save} disabled={pending || saved}>
            {pending ? "Enregistrement…" : saved ? "Enregistré" : "Enregistrer"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
