"use client";

import { useEffect, useState } from "react";
import { useUser as useClerkUser, useAuth } from "@clerk/nextjs";
import { apiRequest } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { setUser } from "@/lib/userSlice";
import type User from "@/interface/user";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function detailDe(data: unknown): string | undefined {
  const d = (data as { detail?: unknown } | null)?.detail;
  return typeof d === "string" ? d : undefined;
}

function parseClerkError(err: unknown): string {
  const e = err as {
    status?: number;
    errors?: { code?: string; message?: string; longMessage?: string }[];
    message?: string;
  };
  if (e?.status === 429) return "Trop de tentatives. Patiente quelques minutes puis réessaie.";
  const first = e?.errors?.[0];
  return first?.longMessage ?? first?.message ?? e?.message ?? "Une erreur est survenue.";
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ParametresPage() {
  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Fil d'ariane + titre */}
        <div>
          <p className="text-sm text-gray-400">
            Stackwaze <span className="px-1">/</span>
            <span className="text-gray-600"> Paramètres</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">Mes paramètres</h1>
        </div>

        <ProfilCard />
        <MotDePasseCard />
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Carte : profil (prénom / nom / e-mail) — via le backend            */
/* ------------------------------------------------------------------ */

function ProfilCard() {
  const { getToken } = useAuth();
  const dispatch = useAppDispatch();
  const storeUser = useAppSelector((s) => s.user.data);

  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Pré-remplit depuis le store Redux dès qu'il est disponible.
  useEffect(() => {
    if (storeUser) {
      setPrenom(storeUser.prenom ?? "");
      setNom(storeUser.nom ?? "");
      setEmail(storeUser.email ?? "");
    }
  }, [storeUser]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    setSubmitting(true);
    try {
      const token = await getToken({ template: "backend-test" });
      const { ok, data } = await apiRequest<User>("/me/profil", token, {
        method: "PATCH",
        body: JSON.stringify({ prenom, nom, email }),
      });
      if (!ok || !data) {
        setError(detailDe(data) ?? "Modification impossible.");
        return;
      }
      dispatch(setUser(data)); // rafraîchit la sidebar immédiatement
      setMessage("Profil mis à jour.");
    } catch {
      setError("Erreur réseau. Réessaie.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-gray-900">Informations personnelles</h2>
      <p className="mt-1 text-sm text-gray-500">
        Modifie ton prénom, ton nom et ton adresse e-mail de connexion.
      </p>

      <div className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Champ label="Prénom" value={prenom} onChange={setPrenom} required />
          <Champ label="Nom" value={nom} onChange={setNom} required />
        </div>
        <Champ label="Adresse e-mail" type="email" value={email} onChange={setEmail} required />
      </div>

      {message && <p className="mt-4 text-sm font-medium text-emerald-600">✓ {message}</p>}
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={submitting || !storeUser}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Carte : mot de passe — via Clerk (côté client)                     */
/* ------------------------------------------------------------------ */

function MotDePasseCard() {
  const { user, isLoaded } = useClerkUser();

  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (nouveau.length < 8) {
      setError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (nouveau !== confirmation) {
      setError("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    if (!user) {
      setError("Session non chargée. Réessaie.");
      return;
    }

    setSubmitting(true);
    try {
      await user.updatePassword({
        currentPassword: actuel,
        newPassword: nouveau,
        signOutOfOtherSessions: true,
      });
      setMessage("Mot de passe mis à jour.");
      setActuel("");
      setNouveau("");
      setConfirmation("");
    } catch (err) {
      setError(parseClerkError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-gray-900">Mot de passe</h2>
      <p className="mt-1 text-sm text-gray-500">
        Choisis un nouveau mot de passe (8 caractères minimum).
      </p>

      <div className="mt-5 space-y-4">
        <Champ
          label="Mot de passe actuel"
          type="password"
          value={actuel}
          onChange={setActuel}
          autoComplete="current-password"
          required
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Champ
            label="Nouveau mot de passe"
            type="password"
            value={nouveau}
            onChange={setNouveau}
            autoComplete="new-password"
            required
          />
          <Champ
            label="Confirmer"
            type="password"
            value={confirmation}
            onChange={setConfirmation}
            autoComplete="new-password"
            required
          />
        </div>
      </div>

      {message && <p className="mt-4 text-sm font-medium text-emerald-600">✓ {message}</p>}
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={submitting || !isLoaded}
          className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-60"
        >
          {submitting ? "Mise à jour…" : "Changer le mot de passe"}
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Sous-composant : champ de formulaire                                */
/* ------------------------------------------------------------------ */

function Champ({
  label,
  value,
  onChange,
  type = "text",
  required,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-gray-700">{label}</label>
      <input
        type={type}
        value={value}
        required={required}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
      />
    </div>
  );
}
