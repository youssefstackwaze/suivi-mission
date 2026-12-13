"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Invitation } from "@/interface/user";
import { apiRequest } from "@/lib/api";
import { useToast } from "@/components/toast";
import ConfirmDialog from "@/components/confirm-dialog";

/* ------------------------------------------------------------------ */
/* Invitations — Ingénieurs d'affaires                                 */
/* ------------------------------------------------------------------ */

export default function IngenieurInvitations() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);
  const { toast } = useToast();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  const isEdit = editId !== null;

  // Charge les ingénieurs d'affaires depuis la base (une fois Clerk prêt & connecté).
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken({ template: "backend-test" });
        const { ok, data } = await apiRequest<
          { id: string; prenom: string; nom: string; email: string; actif: boolean }[]
        >("/ingenieurs-affaires", token, { method: "GET" });
        if (!cancelled && ok && data) {
          setInvitations(
            data.map((x) => ({
              id: x.id,
              email: x.email,
              prenom: x.prenom,
              nom: x.nom,
              statut: !x.actif,
            }))
          );
        }
      } catch {
        /* liste indisponible */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  function openInvite() {
    setEditId(null);
    setPrenom("");
    setNom("");
    setEmail("");
    setFormError("");
    setOpen(true);
  }
  function openEdit(inv: Invitation) {
    setEditId(inv.id);
    setPrenom(inv.prenom ?? "");
    setNom(inv.nom ?? "");
    setEmail(inv.email);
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

  if (isEdit) {
    setFormError("");
    setSubmitting(true);
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest(`/utilisateurs/${editId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ prenom, nom, email }),
      });
      if (!ok) {
        const detail = (data as { detail?: string } | null)?.detail;
        setFormError(detail ?? "Modification impossible.");
        return;
      }
      setInvitations((prev) =>
        prev.map((inv) => (inv.id === editId ? { ...inv, prenom, nom, email } : inv))
      );
    } catch {
      setFormError("Erreur réseau. Réessaie.");
      return;
    } finally {
      setSubmitting(false);
    }
    closeModal();
    return;
  } else {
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
      }>("/ingenieurs-affaires", token, {
        method: "POST",
        body: JSON.stringify({ prenom, nom, email }),
      });

      if (!ok || !data) {
        const detail = (data as { detail?: string } | null)?.detail;
        setFormError(detail ?? "Impossible de créer l'ingénieur d'affaires.");
        return;
      }

      // Le backend a créé l'utilisateur dans Clerk puis l'a enregistré en base.
      setInvitations((prev) => [
        {
          id: data.id,
          clerkUserId: data.clerk_user_id,
          email: data.email,
          prenom: data.prenom,
          nom: data.nom,
        },
        ...prev,
      ]);
    } catch {
      setFormError("Erreur réseau. Réessaie.");
      return;
    } finally {
      setSubmitting(false);
    }
  }

  closeModal();
}

  async function bloquer(id: string) {
    const current = invitations.find((x) => x.id === id);
    if (!current) return;
    const bloque = !current.statut;
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok } = await apiRequest(`/utilisateurs/${id}/blocage`, token, {
        method: "PATCH",
        body: JSON.stringify({ bloque }),
      });
      if (ok) {
        setInvitations((prev) =>
          prev.map((inv) => (inv.id === id ? { ...inv, statut: bloque } : inv))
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
        toast.success("Ingénieur d'affaires supprimé.");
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

  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Fil d'ariane + titre */}
        <div>
          <p className="text-sm text-gray-400">
            Stackwaze <span className="px-1">/</span>
            <span className="text-gray-600"> Ingénieurs d&apos;affaires</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">Ingénieurs d&apos;affaires</h1>
        </div>

        {/* Carte */}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-gray-900">Ingénieurs d&apos;affaires</h2>
                <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                  {invitations.length}
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Comptes ayant accès à la gestion de leurs consultants
              </p>
            </div>
            <button
              onClick={openInvite}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <IconUserPlus /> Inviter un ingénieur d&apos;affaires
            </button>
          </div>

          {/* Tableau */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="px-5 py-3">Nom / E-mail</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invitations.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-5 py-8 text-center text-sm text-gray-400">
                      Aucune invitation pour l&apos;instant.
                    </td>
                  </tr>
                ) : (
                  invitations.map((inv) => (
                    <tr
                      key={inv.id}
                      className={`transition-colors hover:bg-gray-50/70 ${inv.statut ? "bg-red-50/40" : ""}`}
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
                          {inv.statut && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                              Bloqué
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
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
                              inv.statut
                                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                            }`}
                          >
                            {inv.statut ? "Débloquer" : "Bloquer"}
                          </button>
                          <button
                            onClick={() => setASupprimer(inv.id)}
                            className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                          >
                            Supprimer
                          </button>
                        </div>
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
                {isEdit ? "Modifier l'ingénieur d'affaires" : "Inviter un ingénieur d'affaires"}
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
                ? "Mettez à jour les informations de l'ingénieur d'affaires."
                : "Le compte Clerk est créé immédiatement ; l'ingénieur d'affaires définira son mot de passe via « mot de passe oublié »."}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Prénom</label>
                  <input
                    required
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    placeholder="Thomas"
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700">Nom</label>
                  <input
                    required
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="Laurent"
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
                  placeholder="prenom.nom@stackwaze.fr"
                  className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                />
              </div>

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
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <IconSend /> {isEdit ? "Enregistrer" : submitting ? "Création…" : "Envoyer l'invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation de suppression d'un ingénieur d'affaires */}
      <ConfirmDialog
        open={aSupprimer !== null}
        danger
        title="Supprimer cet ingénieur d'affaires ?"
        message={
          <>
            Le compte{" "}
            <strong>{invitations.find((i) => i.id === aSupprimer)?.email ?? ""}</strong>{" "}
            sera définitivement supprimé. Cette action est irréversible.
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

function IconUserPlus() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <line x1="19" x2="19" y1="8" y2="14" /><line x1="22" x2="16" y1="11" y2="11" />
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
