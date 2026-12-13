"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { apiRequest } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";

/* ------------------------------------------------------------------ */
/* Types (réponse de GET /dashboard)                                   */
/* ------------------------------------------------------------------ */

type Stats = {
  consultants_suivis: number;
  total_fiches: number;
  a_risque: number;
  suivi_en_retard: number;
  seuil_jours: number;
};

type ConsultantRowData = {
  id: string;
  trigramme: string;
  nom: string;
  ia: string;
  fiches: number;
  client: string | null;
  partenaire: string | null;
  autres_missions: number;
  mois_en_cours: boolean;
  dernier_point: string | null;
  retard_jours: number | null;
  il_y_a_jours: number | null;
};

type DashboardData = { stats: Stats; consultants: ConsultantRowData[] };

type Referentiel = { id: string; nom: string };

type StatCardData = {
  label: string;
  value: number;
  tone: "indigo" | "amber" | "red";
  icon: ReactNode;
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const router = useRouter();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  // Le consultant n'a pas de tableau de bord : on le renvoie vers son dossier.
  const utilisateur = useAppSelector((s) => s.user.data);
  const statutUser = useAppSelector((s) => s.user.status);
  const estConsultant = utilisateur?.role === "consultant";
  const estIA = utilisateur?.role === "business_engineer";
  // Tant que le rôle n'est pas chargé, on n'affiche pas le tableau de bord
  // (sinon il clignote avant la redirection d'un consultant).
  const roleEnCours = statutUser === "idle" || statutUser === "loading";
  // L'IA a son propre tableau de bord (limité à ses consultants) ; le super
  // admin voit le tableau de bord global.
  const titreDashboard = estIA ? "Mon tableau de bord" : "Tableau de bord global";

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [recherche, setRecherche] = useState("");

  useEffect(() => {
    if (estConsultant && utilisateur) {
      router.replace(`/consultants/${utilisateur.id}`);
    }
  }, [estConsultant, utilisateur, router]);

  // Référentiels pour la modale de création de fiche
  const [clients, setClients] = useState<Referentiel[]>([]);
  const [partenaires, setPartenaires] = useState<Referentiel[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const token = () => getToken({ template: "backend-test" });

  async function rafraichirDashboard() {
    const { ok, data } = await apiRequest<DashboardData>("/dashboard", await token(), {
      method: "GET",
    });
    if (ok && data) setData(data);
  }

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (estConsultant) return; // le consultant est redirigé vers son dossier
    let cancelled = false;
    (async () => {
      try {
        const t = await getToken({ template: "backend-test" });
        const [dash, cli, par] = await Promise.all([
          apiRequest<DashboardData>("/dashboard", t, { method: "GET" }),
          apiRequest<Referentiel[]>("/clients", t, { method: "GET" }),
          apiRequest<Referentiel[]>("/partenaires", t, { method: "GET" }),
        ]);
        if (cancelled) return;
        if (dash.ok && dash.data) setData(dash.data);
        if (cli.ok && cli.data) setClients(cli.data);
        if (par.ok && par.data) setPartenaires(par.data);
      } catch {
        /* dashboard indisponible */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  const stats: StatCardData[] = [
    {
      label: "Consultants suivis",
      value: data?.stats.consultants_suivis ?? 0,
      tone: "indigo",
      icon: <IconUsers />,
    },
    {
      label: "Total fiches de suivi",
      value: data?.stats.total_fiches ?? 0,
      tone: "indigo",
      icon: <IconFolder />,
    },
    {
      label: `Suivi en retard (>${data?.stats.seuil_jours ?? 45}j)`,
      value: data?.stats.suivi_en_retard ?? 0,
      tone: "red",
      icon: <IconClock />,
    },
  ];

  const consultants = useMemo(() => {
    const all = data?.consultants ?? [];
    const q = recherche.trim().toLowerCase();
    if (!q) return all;
    return all.filter((c) =>
      [c.nom, c.trigramme, c.ia, c.client ?? "", c.partenaire ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [data, recherche]);

  // Rôle pas encore chargé, ou consultant en cours de redirection : on n'affiche
  // jamais le tableau de bord (ni le menu super admin) avant de connaître le rôle.
  if (roleEnCours || estConsultant) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl py-16 text-center text-sm text-gray-400">
          {estConsultant ? "Redirection vers vos fiches de mission…" : "Chargement…"}
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Fil d'ariane + titre */}
        <div>
          <p className="text-sm text-gray-400">
            Stackwaze <span className="px-1">/</span>
            <span className="text-gray-600"> {titreDashboard}</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">{titreDashboard}</h1>
          {estIA && (
            <p className="mt-1 text-sm text-gray-500">
              Vos consultants et leurs fiches de suivi.
            </p>
          )}
        </div>

        {/* Cartes KPI */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stats.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>

        {/* Barre d'outils : recherche + actions */}
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400">
                <IconSearch />
              </span>
              <input
                type="text"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher nom, trigramme, client, partenaire…"
                className="w-full rounded-lg border border-gray-300 bg-gray-50 py-2.5 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                <IconFilePlus /> Créer une fiche
              </button>
            </div>
          </div>
        </div>

        {/* Tableau des consultants */}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-5 py-3">Consultant</th>
                  <th className="px-5 py-3">Fiches actives</th>
                  <th className="px-5 py-3">Partenaire / Client (fiche courante)</th>
                  <th className="px-5 py-3">Mois en cours</th>
                  <th className="px-5 py-3">Dernier point IA</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-gray-400">
                      Chargement…
                    </td>
                  </tr>
                ) : consultants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-gray-400">
                      {data && data.consultants.length > 0
                        ? "Aucun consultant ne correspond à la recherche."
                        : "Aucun consultant suivi pour l'instant."}
                    </td>
                  </tr>
                ) : (
                  consultants.map((c) => <ConsultantRow key={c.id} c={c} />)
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <CreerFicheModal
          consultants={data?.consultants ?? []}
          clients={clients}
          partenaires={partenaires}
          getToken={token}
          onClose={() => setModalOpen(false)}
          onCreated={rafraichirDashboard}
        />
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Modale : créer une fiche de mission                                 */
/* ------------------------------------------------------------------ */

function CreerFicheModal({
  consultants,
  clients,
  partenaires,
  getToken,
  onClose,
  onCreated,
}: {
  consultants: { id: string; nom: string; trigramme: string }[];
  clients: Referentiel[];
  partenaires: Referentiel[];
  getToken: () => Promise<string | null>;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
}) {
  const [consultantId, setConsultantId] = useState(consultants[0]?.id ?? "");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [partenaireId, setPartenaireId] = useState(partenaires[0]?.id ?? "");
  const [dateDebut, setDateDebut] = useState(() => new Date().toISOString().slice(0, 10));
  const [lieu, setLieu] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const manque =
    consultants.length === 0 || clients.length === 0 || partenaires.length === 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!consultantId || !clientId || !partenaireId || !dateDebut) {
      setError("Merci de remplir tous les champs obligatoires.");
      return;
    }
    setSubmitting(true);
    try {
      const { ok, data } = await apiRequest("/missions", await getToken(), {
        method: "POST",
        body: JSON.stringify({
          consultant_id: consultantId,
          client_id: clientId,
          partenaire_id: partenaireId,
          date_debut: dateDebut,
          lieu,
        }),
      });
      if (!ok) {
        const detail = (data as { detail?: string } | null)?.detail;
        setError(detail ?? "Création impossible.");
        return;
      }
      await onCreated();
      onClose();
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
              <IconFilePlus />
            </span>
            Créer une nouvelle fiche de mission
          </h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="text-gray-400 transition hover:text-gray-600"
          >
            <IconClose />
          </button>
        </div>

        {manque && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
            Il faut au moins un consultant, un client et un partenaire. Ajoute-les d&apos;abord
            (Consultants / Administration).
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Consultant */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-gray-700">
              Consultant concerné <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={consultantId}
              onChange={(e) => setConsultantId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            >
              {consultants.length === 0 ? (
                <option value="">Aucun consultant</option>
              ) : (
                consultants.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} ({c.trigramme})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Client + Partenaire */}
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

          {/* Date + Lieu */}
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
/* Sous-composants                                                     */
/* ------------------------------------------------------------------ */

function StatCard({ label, value, tone, icon }: StatCardData) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
  } as const;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${tones[tone]}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function ConsultantRow({ c }: { c: ConsultantRowData }) {
  const autres =
    c.autres_missions > 0
      ? ` (+${c.autres_missions} autre${c.autres_missions > 1 ? "s" : ""})`
      : "";
  return (
    <tr className="transition-colors hover:bg-gray-50/70">
      {/* Consultant */}
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600">
            {c.trigramme}
          </div>
          <div className="leading-tight">
            <p className="font-medium text-gray-900">{c.nom}</p>
            <p className="text-xs text-gray-400">IA : {c.ia}</p>
          </div>
        </div>
      </td>

      {/* Fiches actives */}
      <td className="px-5 py-4">
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
          {c.fiches} fiche(s)
        </span>
      </td>

      {/* Partenaire / Client */}
      <td className="px-5 py-4">
        {c.client ? (
          <>
            <p className="font-medium text-gray-900">{c.client}</p>
            <p className="text-xs text-gray-400">
              {c.partenaire ? `via ${c.partenaire}` : "—"}
              {autres}
            </p>
          </>
        ) : (
          <p className="text-sm text-gray-400">Aucune mission</p>
        )}
      </td>

      {/* Mois en cours */}
      <td className="px-5 py-4">
        {c.mois_en_cours ? (
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            Renseigné
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
            À compléter
          </span>
        )}
      </td>

      {/* Dernier point IA */}
      <td className="px-5 py-4">
        {c.dernier_point ? (
          <>
            <p className="font-mono text-xs text-gray-600">{c.dernier_point}</p>
            {c.retard_jours !== null ? (
              <p className="flex items-center gap-1 text-xs font-medium text-red-600">
                <IconAlert small /> Retard ({c.retard_jours}j)
              </p>
            ) : (
              <p className="text-xs text-gray-400">Il y a {c.il_y_a_jours}j</p>
            )}
          </>
        ) : (
          <p className="text-xs text-gray-400">Jamais</p>
        )}
      </td>

      {/* Actions */}
      <td className="px-5 py-4">
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/consultants/${c.id}`}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Ouvrir
          </Link>
        </div>
      </td>
    </tr>
  );
}

/* ------------------------------------------------------------------ */
/* Icônes (SVG inline)                                                 */
/* ------------------------------------------------------------------ */

function IconUsers() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
function IconFolder() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
    </svg>
  );
}
function IconAlert({ small }: { small?: boolean }) {
  const s = small ? 14 : 22;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" /><path d="M12 17h.01" />
    </svg>
  );
}
function IconClock() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
function IconSearch() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
    </svg>
  );
}
function IconFilePlus() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v5h5" />
      <path d="M12 11v6" /><path d="M9 14h6" />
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
