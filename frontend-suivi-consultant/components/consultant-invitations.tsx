"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiRequest } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";
import { useToast } from "@/components/toast";
import ConfirmDialog from "@/components/confirm-dialog";

/* ------------------------------------------------------------------ */
/* Types & données statiques (maquette)                                */
/* ------------------------------------------------------------------ */

type Consultant = {
  id: string;
  email: string;
  ia: string | null; // nom de l'IA (affichage)
  ingenieurId?: string; // id de l'IA (pré-sélection / édition)
  prenom?: string;
  nom?: string;
  clerkUserId?: string;
  bloque?: boolean;
};

type Ingenieur = { id: string; label: string };

/* ------------------------------------------------------------------ */
/* Invitations — Consultants                                           */
/* ------------------------------------------------------------------ */

export default function ConsultantInvitations() {
  // Rôle : le super admin gère tout ; l'ingénieur d'affaires peut seulement
  // ajouter des consultants (assignés à lui-même) et voir les siens.
  const utilisateur = useAppSelector((s) => s.user.data);
  const estSuperAdmin = utilisateur?.role === "super_admin";

  const [invitations, setInvitations] = useState<Consultant[]>([]);
  const [ingenieurs, setIngenieurs] = useState<Ingenieur[]>([]);
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [ia, setIa] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);
  const { toast } = useToast();

  const isEdit = editId !== null;

  // Charge la liste des IA (super admin seulement) et les consultants, une fois
  // Clerk prêt & connecté et le rôle connu.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !utilisateur) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken({ template: "backend-test" });

        // La liste des ingénieurs d'affaires est réservée au super admin. L'IA
        // assigne forcément le consultant à lui-même.
        if (estSuperAdmin) {
          const iaRes = await apiRequest<
            { id: string; prenom: string; nom: string; email: string }[]
          >("/ingenieurs-affaires", token, { method: "GET" });
          if (!cancelled && iaRes.ok && iaRes.data) {
            const list = iaRes.data.map((x) => ({ id: x.id, label: `${x.prenom} ${x.nom}` }));
            setIngenieurs(list);
            if (list[0]) setIa(list[0].id);
          }
        } else {
          setIa(utilisateur.id);
        }

        const consRes = await apiRequest<
          {
            id: string;
            prenom: string;
            nom: string;
            email: string;
            ingenieur_id: string;
            ingenieur_nom: string;
            actif: boolean;
          }[]
        >("/consultants", token, { method: "GET" });
        if (!cancelled && consRes.ok && consRes.data) {
          setInvitations(
            consRes.data.map((c) => ({
              id: c.id,
              email: c.email,
              prenom: c.prenom,
              nom: c.nom,
              ia: c.ingenieur_nom,
              ingenieurId: c.ingenieur_id,
              bloque: !c.actif,
            }))
          );
        }
      } catch {
        /* listes indisponibles */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, estSuperAdmin, utilisateur?.id]);

  function openInvite() {
    setEditId(null);
    setPrenom("");
    setNom("");
    setEmail("");
    // L'IA s'assigne lui-même ; le super admin choisit dans la liste.
    setIa(estSuperAdmin ? ingenieurs[0]?.id ?? "" : utilisateur?.id ?? "");
    setFormError("");
    setOpen(true);
  }
  function openEdit(inv: Consultant) {
    setEditId(inv.id);
    setPrenom(inv.prenom ?? "");
    setNom(inv.nom ?? "");
    setEmail(inv.email);
    setIa(inv.ingenieurId ?? ingenieurs[0]?.id ?? "");
    setFormError("");
    setOpen(true);
  }
  function closeModal() {
    setOpen(false);
    setEditId(null);
    setPrenom("");
    setNom("");
    setEmail("");
    setFormError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const label = ingenieurs.find((x) => x.id === ia)?.label ?? null;

    if (isEdit) {
      setFormError("");
      setSubmitting(true);
      try {
        const token = await getToken({ template: "backend-test" });
        const { ok, data } = await apiRequest(`/utilisateurs/${editId}`, token, {
          method: "PATCH",
          body: JSON.stringify({ prenom, nom, email, ingenieur_id: ia }),
        });
        if (!ok) {
          const detail = (data as { detail?: string } | null)?.detail;
          setFormError(detail ?? "Modification impossible.");
          return;
        }
        setInvitations((prev) =>
          prev.map((inv) =>
            inv.id === editId ? { ...inv, prenom, nom, email, ia: label, ingenieurId: ia } : inv
          )
        );
      } catch {
        setFormError("Erreur réseau. Réessaie.");
        return;
      } finally {
        setSubmitting(false);
      }
      closeModal();
      return;
    }

    setFormError("");
    setSubmitting(true);
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest<{
        id: string;
        prenom: string;
        nom: string;
        email: string;
        clerk_user_id: string;
      }>("/consultants", token, {
        method: "POST",
        body: JSON.stringify({ prenom, nom, email, ingenieur_id: ia }),
      });

      if (!ok || !data) {
        const detail = (data as { detail?: string } | null)?.detail;
        setFormError(detail ?? "Impossible de créer le consultant.");
        return;
      }

      setInvitations((prev) => [
        {
          id: data.id,
          clerkUserId: data.clerk_user_id,
          email: data.email,
          prenom: data.prenom,
          nom: data.nom,
          ia: label,
          ingenieurId: ia,
        },
        ...prev,
      ]);
    } catch {
      setFormError("Erreur réseau. Réessaie.");
      return;
    } finally {
      setSubmitting(false);
    }
    closeModal();
  }

  async function bloquer(id: string) {
    const current = invitations.find((x) => x.id === id);
    if (!current) return;
    const bloque = !current.bloque;
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok } = await apiRequest(`/utilisateurs/${id}/blocage`, token, {
        method: "PATCH",
        body: JSON.stringify({ bloque }),
      });
      if (ok) {
        setInvitations((prev) =>
          prev.map((inv) => (inv.id === id ? { ...inv, bloque } : inv))
        );
      }
    } catch {
      /* échec réseau : on ne touche pas à l'état local */
    }
  }
  async function supprimer() {
    const id = aSupprimer;
    if (!id) return;
    setSuppression(true);
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest(`/utilisateurs/${id}`, token, { method: "DELETE" });
      if (ok) {
        setInvitations((prev) => prev.filter((inv) => inv.id !== id));
        setASupprimer(null);
        toast.success("Consultant supprimé.");
      } else {
        const msg = (data as { detail?: string } | null)?.detail;
        toast.error(typeof msg === "string" ? msg : "Suppression impossible.");
      }
    } catch {
      toast.error("Erreur réseau lors de la suppression.");
    } finally {
      setSuppression(false);
    }
  }

  const aucunIngenieur = ingenieurs.length === 0;

  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Fil d'ariane + titre */}
        <div>
          <p className="text-sm text-gray-400">
            Stackwaze <span className="px-1">/</span>
            <span className="text-gray-600"> Consultants</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">Consultants</h1>
        </div>

        {/* Carte */}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-gray-900">Consultants</h2>
                <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                  {invitations.length}
                </span>
              </div>
            </div>
            <button
              onClick={openInvite}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <IconSend /> Inviter un consultant
            </button>
          </div>

          {/* Tableau */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-5 py-3">Consultant / E-mail</th>
                  <th className="px-5 py-3">Ingénieur d&apos;affaires</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invitations.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-sm text-gray-400">
                      Aucun consultant pour l&apos;instant.
                    </td>
                  </tr>
                ) : (
                  invitations.map((inv) => (
                    <tr
                      key={inv.id}
                      className={`transition-colors hover:bg-gray-50/70 ${inv.bloque ? "bg-red-50/40" : ""}`}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <div className="min-w-0">
                            {inv.prenom ? (
                              <>
                                <p className="font-medium text-gray-900">
                                  {inv.prenom} {inv.nom}
                                </p>
                                <p className="text-xs text-gray-400">{inv.email}</p>
                              </>
                            ) : (
                              <p className="font-medium text-gray-900">{inv.email}</p>
                            )}
                          </div>
                          {inv.bloque && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                              Bloqué
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-gray-600">{inv.ia ?? "—"}</td>

                      <td className="px-5 py-4">
                        {estSuperAdmin ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEdit(inv)}
                              className="inline-flex items-center rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-gray-200"
                            >
                              Modifier
                            </button>
                            <button
                              onClick={() => bloquer(inv.id)}
                              className={`inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                inv.bloque
                                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                              }`}
                            >
                              {inv.bloque ? "Débloquer" : "Bloquer"}
                            </button>
                            <button
                              onClick={() => setASupprimer(inv.id)}
                              className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                            >
                              Supprimer
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end">
                            <span className="text-xs text-gray-300">—</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modale invitation / modification */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-4"
          onClick={closeModal}
        >
          <div
            className="mx-4 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                {isEdit ? "Modifier le consultant" : "Inviter un consultant"}
              </h2>
              <button
                onClick={closeModal}
                aria-label="Fermer"
                className="text-gray-400 transition hover:text-gray-600"
              >
                <IconClose />
              </button>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {isEdit
                ? "Mettez à jour les informations du consultant."
                : "Le compte Clerk est créé immédiatement ; le consultant définira son mot de passe via « mot de passe oublié »."}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Prénom</label>
                  <input
                    required
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    placeholder="Julie"
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Nom</label>
                  <input
                    required
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="Martin"
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Adresse e-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@consultant.fr"
                  className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                />
              </div>

              {estSuperAdmin ? (
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">
                    Ingénieur d&apos;affaires
                  </label>
                  <select
                    required
                    value={ia}
                    onChange={(e) => setIa(e.target.value)}
                    disabled={aucunIngenieur}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-gray-100 disabled:text-gray-400"
                  >
                    {aucunIngenieur ? (
                      <option value="">Aucun ingénieur d&apos;affaires disponible</option>
                    ) : (
                      ingenieurs.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))
                    )}
                  </select>
                  {aucunIngenieur && (
                    <p className="text-xs text-amber-600">
                      Crée d&apos;abord un ingénieur d&apos;affaires pour pouvoir y assigner un consultant.
                    </p>
                  )}
                </div>
              ) : (
                <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
                  Ce consultant vous sera automatiquement rattaché.
                </p>
              )}

              {formError && <p className="text-sm text-red-600">{formError}</p>}

              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting || (!isEdit && estSuperAdmin && aucunIngenieur)}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <IconSend /> {isEdit ? "Enregistrer" : submitting ? "Création…" : "Créer le consultant"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation de suppression d'un consultant */}
      <ConfirmDialog
        open={aSupprimer !== null}
        danger
        title="Supprimer ce consultant ?"
        message={
          <>
            Le compte{" "}
            <strong>{invitations.find((i) => i.id === aSupprimer)?.email ?? ""}</strong>{" "}
            sera définitivement supprimé (ses fiches de mission incluses). Cette action est
            irréversible.
          </>
        }
        confirmLabel="Supprimer"
        cancelLabel="Annuler"
        loading={suppression}
        onConfirm={supprimer}
        onCancel={() => setASupprimer(null)}
      />
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Icônes (SVG inline)                                                 */
/* ------------------------------------------------------------------ */

function IconSend() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
      <path d="m21.854 2.147-10.94 10.939" />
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
