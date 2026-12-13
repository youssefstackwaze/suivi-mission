"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { apiRequest, API_BASE } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";
import { useToast } from "@/components/toast";
import ConfirmDialog from "@/components/confirm-dialog";

/* ------------------------------------------------------------------ */
/* Types (réponse de GET /consultants/{id}/dossier)                    */
/* ------------------------------------------------------------------ */

type Tache = { id: string; libelle: string };
type Mois = {
  id: string | null;
  mois: string;
  declare: boolean;
  verrouille: boolean;
  taches: Tache[];
  // Partie 2 — évaluation mensuelle
  realisations: string[];
  vigilance: string[];
  retour: string;
  perspectives: string[];
  recommandation: string;
};
type Suivi = {
  responsable_client: string;
  interlocuteur_partenaire: string;
  rythme: string;
  dernier_point: string | null;
  equipe: number | null;
};
type Fiche = {
  id: string;
  client: string;
  partenaire: string | null;
  lieu: string;
  date_debut: string;
  a_fiche_suivi: boolean;
  mois: Mois[];
  suivi: Suivi;
};
type Dossier = {
  id: string;
  nom: string;
  trigramme: string;
  ia: string;
  ia_id: string;
  fiches: Fiche[];
};

type Referentiel = { id: string; nom: string };

function detailDe(data: unknown): string | undefined {
  const d = (data as { detail?: unknown } | null)?.detail;
  return typeof d === "string" ? d : undefined;
}

function formaterDate(iso?: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DossierPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  // Rôle de l'utilisateur connecté : le consultant a une vue restreinte
  // (Partie 2 en lecture seule, pas de création / suppression de fiche).
  const utilisateur = useAppSelector((s) => s.user.data);
  const estConsultant = utilisateur?.role === "consultant";

  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [ficheIndex, setFicheIndex] = useState(0);
  const [partie, setPartie] = useState<1 | 2>(1);
  const [moisSel, setMoisSel] = useState<string>("");

  // Référentiels + modale « Nouvelle fiche »
  const [clients, setClients] = useState<Referentiel[]>([]);
  const [partenaires, setPartenaires] = useState<Referentiel[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMenu, setExportMenu] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  // Suppression de fiche : id en attente de confirmation + état de chargement
  const [ficheASupprimer, setFicheASupprimer] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);

  useEffect(() => {
    if (!exportMenu) return;
    function handle(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportMenu(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [exportMenu]);

  // Édition des tâches du mois sélectionné
  const [editing, setEditing] = useState(false);
  const [texte, setTexte] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const token = () => getToken({ template: "backend-test" });

  async function charger(): Promise<Dossier | null> {
    const { ok, data } = await apiRequest<Dossier>(
      `/consultants/${id}/dossier`,
      await token(),
      { method: "GET" }
    );
    if (ok && data) {
      setDossier(data);
      return data;
    }
    return null;
  }

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const t = await getToken({ template: "backend-test" });
        const [dos, cli, par] = await Promise.all([
          apiRequest<Dossier>(`/consultants/${id}/dossier`, t, { method: "GET" }),
          apiRequest<Referentiel[]>("/clients", t, { method: "GET" }),
          apiRequest<Referentiel[]>("/partenaires", t, { method: "GET" }),
        ]);
        if (cancelled) return;
        if (dos.ok && dos.data) setDossier(dos.data);
        if (cli.ok && cli.data) setClients(cli.data);
        if (par.ok && par.data) setPartenaires(par.data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, id]);

  async function apresCreationFiche(missionId: string) {
    const d = await charger();
    if (d) {
      const idx = d.fiches.findIndex((f) => f.id === missionId);
      if (idx >= 0) setFicheIndex(idx);
    }
    setModalOpen(false);
  }

  const fiche: Fiche | undefined = dossier?.fiches[ficheIndex];

  // Sélectionne le dernier mois (courant) quand la fiche change.
  useEffect(() => {
    if (fiche && fiche.mois.length > 0) {
      setMoisSel(fiche.mois[fiche.mois.length - 1].mois);
    } else {
      setMoisSel("");
    }
    setEditing(false);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficheIndex, dossier]);

  const moisCourant: Mois | undefined = useMemo(
    () => fiche?.mois.find((m) => m.mois === moisSel),
    [fiche, moisSel]
  );

  function ouvrirEditeur() {
    setTexte(moisCourant?.taches.map((t) => t.libelle).join("\n") ?? "");
    setEditing(true);
    setError("");
  }

  async function enregistrerTaches() {
    if (!fiche || !moisSel) return;
    const libelles = texte
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    setSaving(true);
    setError("");
    try {
      const { ok, data } = await apiRequest(
        `/missions/${fiche.id}/mois/${moisSel}/taches`,
        await token(),
        { method: "PUT", body: JSON.stringify({ libelles }) }
      );
      if (!ok) {
        setError(detailDe(data) ?? "Enregistrement impossible.");
        return;
      }
      await charger();
      setEditing(false);
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setSaving(false);
    }
  }

  async function exporterFiche(format: "docx" | "pdf") {
    if (!fiche || !dossier) return;
    setExporting(true);
    try {
      const t = await token();
      const res = await fetch(`${API_BASE}/missions/${fiche.id}/export?format=${format}`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (!res.ok) {
        toast.error("Export impossible.");
        return;
      }
      const blob = await res.blob();
      // Nom de fichier depuis l'en-tête, sinon reconstruit
      const cd = res.headers.get("Content-Disposition") ?? "";
      const match = cd.match(/filename="?([^"]+)"?/);
      const filename =
        match?.[1] ?? `mission_${dossier.trigramme}_${fiche.client}.${format}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Fiche exportée en ${format.toUpperCase()}.`);
    } catch {
      toast.error("Erreur réseau lors de l'export.");
    } finally {
      setExporting(false);
    }
  }

  async function supprimerFiche() {
    const missionId = ficheASupprimer;
    if (!missionId) return;
    setSuppression(true);
    try {
      const { ok, data } = await apiRequest(`/missions/${missionId}`, await token(), {
        method: "DELETE",
      });
      if (!ok) {
        toast.error(detailDe(data) ?? "Suppression impossible.");
        return;
      }
      setFicheIndex(0);
      await charger();
      setFicheASupprimer(null);
      toast.success("Fiche supprimée.");
    } catch {
      toast.error("Erreur réseau. Réessaie.");
    } finally {
      setSuppression(false);
    }
  }

  async function basculerVerrou() {
    if (!fiche || !moisCourant) return;
    setError("");
    try {
      const { ok, data } = await apiRequest(
        `/missions/${fiche.id}/mois/${moisSel}/verrouillage`,
        await token(),
        { method: "PATCH", body: JSON.stringify({ verrouille: !moisCourant.verrouille }) }
      );
      if (!ok) {
        setError(detailDe(data) ?? "Action impossible.");
        return;
      }
      await charger();
    } catch {
      setError("Erreur réseau. Réessaie.");
    }
  }

  if (loading) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl py-16 text-center text-sm text-gray-400">
          Chargement du dossier…
        </div>
      </main>
    );
  }

  if (!dossier) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-4 py-16 text-center">
          <p className="text-sm text-gray-500">Dossier introuvable.</p>
          <button
            onClick={() => router.push("/dashboard")}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Retour au tableau de bord
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Fil d'ariane */}
        <p className="text-sm text-gray-400">
          Stackwaze <span className="px-1">/</span>
          <span className="text-gray-600">
            {" "}
            Dossier {dossier.trigramme} — {fiche?.client ?? "—"}
          </span>
        </p>

        {/* En-tête consultant */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-600">
                {dossier.trigramme}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-semibold text-gray-900">{dossier.nom}</h1>
                  <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                    {dossier.fiches.length} fiche(s)
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-gray-500">
                  {fiche?.partenaire && <>Partenaire : {fiche.partenaire} • </>}
                  {fiche && <>Client : {fiche.client} • </>}
                  IA référent : {dossier.ia}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {!estConsultant && (
                <button
                  onClick={() => setModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  <IconFile /> Nouvelle fiche
                </button>
              )}
              <div ref={exportRef} className="relative">
                <button
                  onClick={() => setExportMenu((v) => !v)}
                  disabled={exporting}
                  className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
                >
                  <IconExport /> {exporting ? "Export…" : "Exporter"}
                  <IconChevronDown />
                </button>
                {exportMenu && (
                  <div className="absolute right-0 top-full z-10 mt-1 w-44 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg">
                    <button
                      onClick={() => {
                        setExportMenu(false);
                        exporterFiche("docx");
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                      <IconExport /> Word (.docx)
                    </button>
                    <div className="h-px bg-gray-100" />
                    <button
                      onClick={() => {
                        setExportMenu(false);
                        exporterFiche("pdf");
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                    >
                      <IconExport /> PDF
                    </button>
                  </div>
                )}
              </div>
              {!estConsultant && (
                <button
                  onClick={() => router.push("/dashboard")}
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  Retour liste
                </button>
              )}
            </div>
          </div>

          {/* Onglets fiches */}
          {dossier.fiches.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Fiches du consultant :
              </span>
              {dossier.fiches.map((f, i) => {
                const selected = i === ficheIndex;
                return (
                  <div
                    key={f.id}
                    className={`inline-flex items-center gap-1 rounded-lg py-1 pl-3 text-xs font-semibold transition ${
                      estConsultant ? "pr-3" : "pr-1.5"
                    } ${selected ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-700"}`}
                  >
                    <button
                      onClick={() => setFicheIndex(i)}
                      className="inline-flex items-center gap-1.5 py-0.5"
                    >
                      <IconFile /> Fiche #{i + 1} : {f.client}
                      {f.partenaire ? ` (${f.partenaire})` : ""}
                    </button>
                    {!estConsultant && (
                      <button
                        onClick={() => setFicheASupprimer(f.id)}
                        aria-label="Supprimer la fiche"
                        title="Supprimer la fiche"
                        className={`rounded p-1 transition ${
                          selected
                            ? "text-white/70 hover:bg-white/20 hover:text-white"
                            : "text-gray-400 hover:bg-red-50 hover:text-red-600"
                        }`}
                      >
                        <IconTrash />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {dossier.fiches.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-400 shadow-sm">
            Aucune fiche de mission pour ce consultant. Crée-en une depuis le tableau de bord.
          </div>
        ) : (
          <>
            {/* Onglets Partie 1 / Partie 2 */}
            <div className="flex items-center gap-6 border-b border-gray-200">
              <TabPartie active={partie === 1} onClick={() => setPartie(1)}>
                Partie 1 — Tâches réalisées (Consultant)
              </TabPartie>
              <TabPartie active={partie === 2} onClick={() => setPartie(2)}>
                Partie 2 — Fiche de suivi (Ingénieur d&apos;affaires)
              </TabPartie>
            </div>

            {partie === 1 ? (
              !fiche || fiche.mois.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 shadow-sm">
                  Cette mission démarre le {formaterDate(fiche?.date_debut)}. Vous ne
                  pouvez pas déclarer de tâches pour un mois futur — la déclaration sera
                  disponible à partir de ce mois-là.
                </div>
              ) : (
              <>
                {/* Frise chronologique */}
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                  <h2 className="text-sm font-semibold text-gray-700">
                    Frise chronologique des mois de cette fiche
                  </h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {fiche?.mois.map((m) => {
                      const selected = m.mois === moisSel;
                      return (
                        <button
                          key={m.mois}
                          onClick={() => {
                            setMoisSel(m.mois);
                            setEditing(false);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                            selected
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          {m.mois}
                          {m.verrouille ? (
                            <IconLock />
                          ) : m.declare && m.taches.length > 0 ? (
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Déclaration du mois */}
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-sm font-semibold text-gray-700">
                      Déclaration du mois : <span className="text-indigo-600">{moisSel}</span>
                      {moisCourant?.verrouille && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">
                          <IconLock /> Verrouillé
                        </span>
                      )}
                    </h2>
                    <button
                      onClick={basculerVerrou}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                    >
                      <IconLock />
                      {moisCourant?.verrouille ? "Déverrouiller le mois" : "Verrouiller le mois"}
                    </button>
                  </div>

                  {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

                  <div className="mt-5">
                    {editing ? (
                      <div className="space-y-3">
                        <label className="block text-sm font-medium text-gray-700">
                          Tâches réalisées (une par ligne)
                        </label>
                        <textarea
                          value={texte}
                          onChange={(e) => setTexte(e.target.value)}
                          rows={6}
                          placeholder={"Ex :\nDéveloppement du module de facturation\nRéunion de suivi hebdomadaire"}
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditing(false)}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                          >
                            Annuler
                          </button>
                          <button
                            onClick={enregistrerTaches}
                            disabled={saving}
                            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                          >
                            <IconCheck /> {saving ? "Enregistrement…" : "Enregistrer"}
                          </button>
                        </div>
                      </div>
                    ) : moisCourant && moisCourant.taches.length > 0 ? (
                      <div className="space-y-2">
                        <ul className="space-y-2">
                          {moisCourant.taches.map((t) => (
                            <li
                              key={t.id}
                              className="flex items-start gap-2 rounded-lg border border-gray-100 bg-gray-50/60 px-3 py-2 text-sm text-gray-700"
                            >
                              <span className="mt-0.5 text-emerald-500">
                                <IconCheck />
                              </span>
                              {t.libelle}
                            </li>
                          ))}
                        </ul>
                        {!moisCourant.verrouille && (
                          <div className="flex justify-end">
                            <button
                              onClick={ouvrirEditeur}
                              className="rounded-lg bg-gray-100 px-3.5 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-200"
                            >
                              Modifier les tâches
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-8 text-center">
                        <p className="text-sm text-gray-400">
                          Aucune tâche n&apos;a encore été saisie pour ce mois.
                        </p>
                        {!moisCourant?.verrouille && (
                          <button
                            onClick={ouvrirEditeur}
                            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                          >
                            <IconCheck /> Saisir les tâches du mois
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
              )
            ) : fiche ? (
              <FicheSuiviForm
                key={fiche.id}
                fiche={fiche}
                getToken={token}
                readOnly={estConsultant}
                onSaved={async () => {
                  await charger();
                }}
              />
            ) : null}
          </>
        )}
      </div>

      {modalOpen && dossier && (
        <NouvelleFicheModal
          consultantId={dossier.id}
          clients={clients}
          partenaires={partenaires}
          getToken={token}
          onClose={() => setModalOpen(false)}
          onCreated={apresCreationFiche}
        />
      )}

      {/* Confirmation de suppression de fiche (remplace window.confirm) */}
      <ConfirmDialog
        open={ficheASupprimer !== null}
        danger
        title="Supprimer cette fiche de mission ?"
        message="La fiche, ses tâches et sa fiche de suivi seront définitivement supprimées. Cette action est irréversible."
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        loading={suppression}
        onConfirm={supprimerFiche}
        onCancel={() => setFicheASupprimer(null)}
      />
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Modale : nouvelle fiche de mission (consultant fixé)                */
/* ------------------------------------------------------------------ */

function NouvelleFicheModal({
  consultantId,
  clients,
  partenaires,
  getToken,
  onClose,
  onCreated,
}: {
  consultantId: string;
  clients: Referentiel[];
  partenaires: Referentiel[];
  getToken: () => Promise<string | null>;
  onClose: () => void;
  onCreated: (missionId: string) => Promise<void> | void;
}) {
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [partenaireId, setPartenaireId] = useState(partenaires[0]?.id ?? "");
  const [dateDebut, setDateDebut] = useState(() => new Date().toISOString().slice(0, 10));
  const [lieu, setLieu] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const manque = clients.length === 0 || partenaires.length === 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!clientId || !partenaireId || !dateDebut) {
      setError("Merci de remplir tous les champs obligatoires.");
      return;
    }
    setSubmitting(true);
    try {
      const { ok, data } = await apiRequest<{ id: string }>("/missions", await getToken(), {
        method: "POST",
        body: JSON.stringify({
          consultant_id: consultantId,
          client_id: clientId,
          partenaire_id: partenaireId,
          date_debut: dateDebut,
          lieu,
        }),
      });
      if (!ok || !data) {
        setError(detailDe(data) ?? "Création impossible.");
        return;
      }
      await onCreated(data.id);
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <span className="text-indigo-600">
              <IconFile />
            </span>
            Créer une nouvelle fiche de mission
          </h2>
          <button onClick={onClose} aria-label="Fermer" className="text-gray-400 transition hover:text-gray-600">
            <IconClose />
          </button>
        </div>

        {manque && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
            Il faut au moins un client et un partenaire. Ajoute-les d&apos;abord dans Administration.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700">
                Client <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              >
                {clients.length === 0 ? (
                  <option value="">Aucun client</option>
                ) : (
                  clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700">
                Partenaire <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={partenaireId}
                onChange={(e) => setPartenaireId(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              >
                {partenaires.length === 0 ? (
                  <option value="">Aucun partenaire</option>
                ) : (
                  partenaires.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700">
                Date de début de mission <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700">Lieu / Modalité</label>
              <input
                type="text"
                value={lieu}
                onChange={(e) => setLieu(e.target.value)}
                placeholder="Ex: Paris (Hybride)"
                className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting || manque}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Création…" : "Créer la fiche"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Partie 2 — Fiche de suivi (Ingénieur d'affaires)                    */
/* ------------------------------------------------------------------ */

function FicheSuiviForm({
  fiche,
  getToken,
  onSaved,
  readOnly = false,
}: {
  fiche: Fiche;
  getToken: () => Promise<string | null>;
  onSaved: () => Promise<void> | void;
  readOnly?: boolean;
}) {
  const { toast } = useToast();
  const s = fiche.suivi;
  const [lieu, setLieu] = useState(fiche.lieu);
  const [responsable, setResponsable] = useState(s.responsable_client);
  const [interlocuteur, setInterlocuteur] = useState(s.interlocuteur_partenaire);
  const [rythme, setRythme] = useState(s.rythme);
  const [dateDebut, setDateDebut] = useState(fiche.date_debut);
  const [dernierPoint, setDernierPoint] = useState(s.dernier_point ?? "");
  const [equipe, setEquipe] = useState(s.equipe != null ? String(s.equipe) : "");

  // Section 2 — évaluation rattachée au mois sélectionné
  const moisDispo = fiche.mois;
  const [moisSuivi, setMoisSuivi] = useState(
    moisDispo.length ? moisDispo[moisDispo.length - 1].mois : ""
  );
  const [realisations, setRealisations] = useState("");
  const [vigilance, setVigilance] = useState("");
  const [retour, setRetour] = useState("");
  const [perspectives, setPerspectives] = useState("");
  const [recommandation, setRecommandation] = useState("");

  // (Re)charge les champs de la section 2 au changement de mois (ou après
  // rechargement des données de la fiche).
  useEffect(() => {
    const m = moisDispo.find((x) => x.mois === moisSuivi);
    setRealisations((m?.realisations ?? []).join("\n"));
    setVigilance((m?.vigilance ?? []).join("\n"));
    setRetour(m?.retour ?? "");
    setPerspectives((m?.perspectives ?? []).join("\n"));
    setRecommandation(m?.recommandation ?? "");
  }, [moisSuivi, moisDispo]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const lignes = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean);

  async function handleSave() {
    setMessage("");
    setError("");
    if (!dateDebut) {
      setError("La date de début est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      const t = await getToken();

      // 1. Section 1 — contexte global de la mission
      const r1 = await apiRequest(`/missions/${fiche.id}/fiche-suivi`, t, {
        method: "PUT",
        body: JSON.stringify({
          lieu,
          responsable_client: responsable,
          interlocuteur_partenaire: interlocuteur,
          rythme,
          date_debut: dateDebut,
          dernier_point: dernierPoint || null,
          equipe: equipe.trim() === "" ? null : Number(equipe),
        }),
      });
      if (!r1.ok) {
        setError(detailDe(r1.data) ?? "Enregistrement impossible.");
        return;
      }

      // 2. Section 2 — évaluation du mois sélectionné (s'il y en a un)
      if (moisSuivi) {
        const r2 = await apiRequest(`/missions/${fiche.id}/mois/${moisSuivi}/suivi`, t, {
          method: "PUT",
          body: JSON.stringify({
            realisations: lignes(realisations),
            vigilance: lignes(vigilance),
            retour,
            perspectives: lignes(perspectives),
            recommandation,
          }),
        });
        if (!r2.ok) {
          setError(detailDe(r2.data) ?? "Enregistrement de l'évaluation impossible.");
          return;
        }
      }

      await onSaved();
      setMessage("Fiche de suivi enregistrée.");
      toast.success("Fiche de suivi enregistrée.");
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {readOnly && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          <span className="mt-0.5 text-amber-600">
            <IconLock />
          </span>
          Mode consultation uniquement : la fiche de suivi est renseignée par votre ingénieur
          d&apos;affaires.
        </div>
      )}

      {/* 1. Informations de mission */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-gray-900">1. Informations de mission</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Client" value={fiche.client} onChange={() => {}} readOnly />
          <Field label="Partenaire" value={fiche.partenaire ?? ""} onChange={() => {}} readOnly />
          <Field label="Lieu / Modalité" value={lieu} onChange={setLieu} readOnly={readOnly} />
          <Field
            label="Responsable côté client"
            value={responsable}
            onChange={setResponsable}
            readOnly={readOnly}
          />
          <Field
            label="Interlocuteur partenaire"
            value={interlocuteur}
            onChange={setInterlocuteur}
            readOnly={readOnly}
          />
          <Field
            label="Rythme / Télétravail"
            value={rythme}
            onChange={setRythme}
            readOnly={readOnly}
          />
          <Field
            label="Date de début"
            type="date"
            value={dateDebut}
            onChange={setDateDebut}
            readOnly={readOnly}
          />
          <Field
            label="Dernier point de suivi interne"
            type="date"
            value={dernierPoint}
            onChange={setDernierPoint}
            readOnly={readOnly}
          />
          <Field
            label="Taille de l'équipe"
            type="number"
            value={equipe}
            onChange={setEquipe}
            placeholder="9"
            readOnly={readOnly}
          />
        </div>
      </div>

      {/* 2. État de la mission & Recommandation (mensuelle) */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-gray-900">
            2. État de la mission &amp; Recommandation Stackwaze
          </h2>
          {moisDispo.length > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-gray-500">Mois :</span>
              <select
                value={moisSuivi}
                onChange={(e) => setMoisSuivi(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              >
                {moisDispo.map((m) => (
                  <option key={m.mois} value={m.mois}>
                    {m.mois}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Cette évaluation est enregistrée pour le mois sélectionné (un historique par mois).
        </p>
        {moisDispo.length === 0 ? (
          <p className="mt-4 text-sm text-gray-600">
            Aucun mois disponible pour le moment — l&apos;évaluation mensuelle sera possible dès que
            la mission aura démarré (1er mois de la frise).
          </p>
        ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Area
            label="Réalisations marquantes (une par ligne)"
            value={realisations}
            onChange={setRealisations}
            readOnly={readOnly}
          />
          <Area
            label="Points de vigilance (une par ligne)"
            value={vigilance}
            onChange={setVigilance}
            readOnly={readOnly}
          />
          <Area
            label="Retour global (client & consultant)"
            value={retour}
            onChange={setRetour}
            readOnly={readOnly}
          />
          <Area
            label="Perspectives (une par ligne)"
            value={perspectives}
            onChange={setPerspectives}
            readOnly={readOnly}
          />
          <div className="md:col-span-2">
            <Area
              label="Recommandation Stackwaze"
              value={recommandation}
              onChange={setRecommandation}
              readOnly={readOnly}
            />
          </div>
        </div>
        )}

        {!readOnly && (
          <>
            {message && <p className="mt-4 text-sm font-medium text-emerald-600">✓ {message}</p>}
            {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

            <div className="mt-5 flex justify-end">
              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                <IconCheck /> {saving ? "Enregistrement…" : "Enregistrer la fiche de suivi"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  readOnly,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  readOnly?: boolean;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 ${
          readOnly ? "bg-gray-100 text-gray-500" : "bg-gray-50"
        }`}
      />
    </div>
  );
}

function Area({
  label,
  value,
  onChange,
  readOnly,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <textarea
        value={value}
        rows={4}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 ${
          readOnly ? "bg-gray-100 text-gray-500" : "bg-gray-50"
        }`}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sous-composants                                                     */
/* ------------------------------------------------------------------ */

function TabPartie({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px border-b-2 px-1 py-3 text-sm font-medium transition ${
        active
          ? "border-indigo-600 text-indigo-700"
          : "border-transparent text-gray-500 hover:text-gray-700"
      }`}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Icônes (SVG inline)                                                 */
/* ------------------------------------------------------------------ */

function IconFile() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v5h5" />
    </svg>
  );
}
function IconExport() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}
function IconLock() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
function IconTrash() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
    </svg>
  );
}
function IconChevronDown() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
