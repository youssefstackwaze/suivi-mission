"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@clerk/nextjs";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { Lock } from "lucide-react";
import { Card, Button, Input, Field } from "./ui";

// Doit rester aligné sur REVEAL_WINDOW_MINUTES de src/lib/reveal.ts. La valeur
// est dupliquée plutôt qu'importée : ce module serveur tire auth(), qui n'a
// rien à faire dans le bundle navigateur.
const REVEAL_MINUTES = 15;

/**
 * Écran affiché à la place des données financières tant que l'identité n'a pas
 * été reconfirmée.
 *
 * Point important : ce composant ne masque rien. Quand il s'affiche, le serveur
 * n'a tout simplement pas calculé les montants — ils ne sont ni dans le HTML,
 * ni dans la charge utile React. Ouvrir les outils de développement ne révèle
 * rien, contrairement à un floutage CSS.
 *
 * Le formulaire est le nôtre, mais la vérification reste celle de Clerk : on
 * pilote `session.startVerification()` puis `attemptFirstFactorVerification()`.
 * Le mot de passe n'est jamais comparé par notre code, et c'est Clerk qui met à
 * jour l'âge de vérification du token — la valeur que le serveur contrôle.
 */
export default function RevealGate({ what = "Ces données" }: { what?: string }) {
  const router = useRouter();
  const { session } = useSession();

  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session || pending) return;

    setPending(true);
    setError(null);

    try {
      await session.startVerification({ level: "first_factor" });

      const result = await session.attemptFirstFactorVerification({
        strategy: "password",
        password,
      });

      if (result.status !== "complete") {
        setError(
          result.status === "needs_second_factor"
            ? "Ce compte exige un second facteur, que cet écran ne gère pas."
            : `Vérification interrompue (statut : ${result.status}).`
        );
        return;
      }

      setPassword("");
      // Les montants n'ont jamais été envoyés : il faut refaire le rendu côté
      // serveur pour qu'ils soient calculés et transmis.
      router.refresh();
    } catch (err) {
      setError(
        isClerkAPIResponseError(err)
          ? err.errors[0]?.longMessage || err.errors[0]?.message || "Mot de passe incorrect."
          : "Mot de passe incorrect."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="max-w-md mx-auto py-9 px-8">
      <div className="h-11 w-11 rounded-full bg-ink-700 text-mist-300 grid place-items-center mx-auto mb-4">
        <Lock size={18} />
      </div>

      <h2 className="text-base font-semibold text-mist-50 text-center">Montants protégés</h2>

      <p className="text-13 text-mist-400 mt-2 mb-6 text-center leading-relaxed">
        {what} ne sont pas chargées tant que tu n&apos;as pas confirmé ton identité.
        Saisis ton mot de passe pour les afficher pendant {REVEAL_MINUTES} minutes.
      </p>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Mot de passe">
          <Input
            type="password"
            required
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </Field>

        {error && (
          <p className="text-13 text-negative-400 bg-negative-500/10 ring-1 ring-inset ring-negative-500/25 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={pending || !session}>
          {pending ? "Vérification…" : "Afficher les montants"}
        </Button>
      </form>
    </Card>
  );
}
