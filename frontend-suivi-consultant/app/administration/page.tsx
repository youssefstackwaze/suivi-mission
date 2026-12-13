"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiRequest } from "@/lib/api";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type Referentiel = { id: string; nom: string };

/** Récupère le message d'erreur FastAPI s'il s'agit bien d'une chaîne. */
function detailDe(data: unknown): string | undefined {
  const d = (data as { detail?: unknown } | null)?.detail;
  return typeof d === "string" ? d : undefined;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AdministrationPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [clients, setClients] = useState<Referentiel[]>([]);
  const [partenaires, setPartenaires] = useState<Referentiel[]>([]);

  const [seuil, setSeuil] = useState(45);
  const [seuilApplique, setSeuilApplique] = useState(false);
  const [seuilError, setSeuilError] = useState("");
  const [seuilSubmitting, setSeuilSubmitting] = useState(false);

  const [newClient, setNewClient] = useState("");
  const [newPartenaire, setNewPartenaire] = useState("");
  const [clientError, setClientError] = useState("");
  const [partenaireError, setPartenaireError] = useState("");

  const [loading, setLoading] = useState(true);

  // Charge la configuration + les référentiels une fois Clerk prêt & connecté.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken({ template: "backend-test" });
        const [confRes, cliRes, parRes] = await Promise.all([
          apiRequest<{ seuil_alerte_jours: number }>(
            "/administration/configuration",
            token,
            { method: "GET" }
          ),
          apiRequest<Referentiel[]>("/clients", token, { method: "GET" }),
          apiRequest<Referentiel[]>("/partenaires", token, { method: "GET" }),
        ]);
        if (cancelled) return;
        if (confRes.ok && confRes.data) setSeuil(confRes.data.seuil_alerte_jours);
        if (cliRes.ok && cliRes.data) setClients(cliRes.data);
        if (parRes.ok && parRes.data) setPartenaires(parRes.data);
      } catch {
        /* référentiels indisponibles */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  async function appliquerSeuil() {
    setSeuilApplique(false);
    setSeuilError("");
    if (!Number.isFinite(seuil) || seuil < 1) {
      setSeuilError("Le seuil doit être d'au moins 1 jour.");
      return;
    }
    setSeuilSubmitting(true);
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest<{ seuil_alerte_jours: number }>(
        "/administration/configuration",
        token,
        { method: "PUT", body: JSON.stringify({ seuil_alerte_jours: seuil }) }
      );
      if (!ok || !data) {
        setSeuilError(detailDe(data) ?? "Mise à jour impossible.");
        return;
      }
      setSeuil(data.seuil_alerte_jours);
      setSeuilApplique(true);
    } catch {
      setSeuilError("Erreur réseau. Réessaie.");
    } finally {
      setSeuilSubmitting(false);
    }
  }

  async function ajouterClient() {
    const nom = newClient.trim();
    if (!nom) return;
    setClientError("");
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest<Referentiel>("/clients", token, {
        method: "POST",
        body: JSON.stringify({ nom }),
      });
      if (!ok || !data) {
        setClientError(detailDe(data) ?? "Ajout impossible.");
        return;
      }
      setClients((prev) =>
        [...prev, data].sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
      );
      setNewClient("");
    } catch {
      setClientError("Erreur réseau. Réessaie.");
    }
  }

  async function supprimerClient(id: string) {
    setClientError("");
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest(`/clients/${id}`, token, {
        method: "DELETE",
      });
      if (!ok) {
        setClientError(detailDe(data) ?? "Suppression impossible.");
        return;
      }
      setClients((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setClientError("Erreur réseau. Réessaie.");
    }
  }

  async function ajouterPartenaire() {
    const nom = newPartenaire.trim();
    if (!nom) return;
    setPartenaireError("");
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest<Referentiel>("/partenaires", token, {
        method: "POST",
        body: JSON.stringify({ nom }),
      });
      if (!ok || !data) {
        setPartenaireError(detailDe(data) ?? "Ajout impossible.");
        return;
      }
      setPartenaires((prev) =>
        [...prev, data].sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
      );
      setNewPartenaire("");
    } catch {
      setPartenaireError("Erreur réseau. Réessaie.");
    }
  }

  async function supprimerPartenaire(id: string) {
    setPartenaireError("");
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest(`/partenaires/${id}`, token, {
        method: "DELETE",
      });
      if (!ok) {
        setPartenaireError(detailDe(data) ?? "Suppression impossible.");
        return;
      }
      setPartenaires((prev) => prev.filter((p) => p.id !== id));
    } catch {
      setPartenaireError("Erreur réseau. Réessaie.");
    }
  }

  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Fil d'ariane + titre */}
        <div>
          <p className="text-sm text-gray-400">
            Stackwaze <span className="px-1">/</span>
            <span className="text-gray-600"> Administration &amp; Référentiels</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">
            Administration &amp; Référentiels
          </h1>
        </div>

        {/* Configuration globale */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Configuration globale</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label htmlFor="seuil" className="flex-1 text-sm text-gray-600">
              Seuil d&apos;alerte «&nbsp;suivi en retard&nbsp;» (jours) :
            </label>
            <input
              id="seuil"
              type="number"
              min={1}
              value={seuil}
              disabled={loading}
              onChange={(e) => {
                setSeuil(Number(e.target.value));
                setSeuilApplique(false);
                setSeuilError("");
              }}
              className="w-20 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-gray-100"
            />
            <button
              onClick={appliquerSeuil}
              disabled={loading || seuilSubmitting}
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
            >
              {seuilSubmitting ? "Enregistrement…" : "Appliquer"}
            </button>
          </div>
          {seuilApplique && (
            <p className="mt-2 text-xs font-medium text-emerald-600">
              ✓ Seuil mis à jour ({seuil} jours)
            </p>
          )}
          {seuilError && <p className="mt-2 text-xs font-medium text-red-600">{seuilError}</p>}
        </div>

        {/* Référentiels Clients & Partenaires */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Référentiels Clients &amp; Partenaires
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Referentiel
              titre="Clients référencés"
              items={clients}
              loading={loading}
              placeholder="Nouveau client…"
              value={newClient}
              error={clientError}
              onChange={setNewClient}
              onAdd={ajouterClient}
              onDelete={supprimerClient}
            />
            <Referentiel
              titre="Partenaires référencés"
              items={partenaires}
              loading={loading}
              placeholder="Nouveau partenaire…"
              value={newPartenaire}
              error={partenaireError}
              onChange={setNewPartenaire}
              onAdd={ajouterPartenaire}
              onDelete={supprimerPartenaire}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Sous-composants                                                     */
/* ------------------------------------------------------------------ */

function Referentiel({
  titre,
  items,
  loading,
  placeholder,
  value,
  error,
  onChange,
  onAdd,
  onDelete,
}: {
  titre: string;
  items: Referentiel[];
  loading: boolean;
  placeholder: string;
  value: string;
  error: string;
  onChange: (v: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700">{titre}</h3>
      {loading ? (
        <p className="mt-2 text-sm text-gray-400">Chargement…</p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-sm text-gray-400">Aucun élément.</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((item) => (
            <li
              key={item.id}
              className="group flex items-center gap-2 text-sm text-gray-600"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <span className="min-w-0 flex-1 truncate">{item.nom}</span>
              <button
                onClick={() => onDelete(item.id)}
                aria-label={`Supprimer ${item.nom}`}
                className="shrink-0 rounded p-1 text-gray-300 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
              >
                <IconTrash />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <input
          value={value}
          disabled={loading}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-gray-100"
        />
        <button
          onClick={onAdd}
          disabled={loading}
          aria-label="Ajouter"
          className="flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3 text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          <IconPlus />
        </button>
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Icônes (SVG inline)                                                 */
/* ------------------------------------------------------------------ */

function IconPlus() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14" /><path d="M5 12h14" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
