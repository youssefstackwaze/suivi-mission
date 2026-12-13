"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useSignInSignal } from "@clerk/nextjs/experimental";

import { Input, Button, Card, Field } from "@/components/ui";

// Le mot de passe peut être accepté sans que la connexion aboutisse : Clerk
// s'arrête alors sur un statut intermédiaire. Ces cas viennent de la
// configuration de l'instance, pas des identifiants saisis — d'où des messages
// qui nomment la cause réelle plutôt qu'un « erreur » générique.
function explainStatus(status: string): string {
  switch (status) {
    case "needs_second_factor":
      return "Un second facteur par email est exigé (Device Trust), et la nouvelle API Clerk ne le gère pas en v6. Désactive Device Trust dans le dashboard Clerk.";
    case "needs_first_factor":
      return "La connexion par mot de passe n'est pas activée sur cette instance Clerk.";
    case "needs_new_password":
      return "Ce compte doit définir un nouveau mot de passe avant de pouvoir se connecter.";
    case "needs_identifier":
      return "Identifiant manquant.";
    default:
      return `Connexion interrompue par Clerk (statut : ${status}).`;
  }
}

export default function LoginPage() {
  const router = useRouter();

  // Nouvelle API Clerk (signals). En v6 elle vit derrière /experimental ;
  // à la racine, useSignIn() sert encore l'API classique.
  const { signIn, fetchStatus } = useSignInSignal();

  const { isSignedIn } = useUser();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // fetchStatus est piloté par Clerk : plus besoin d'un état de chargement
  // maison, qui pouvait se désynchroniser de la requête réelle.
  const loading = fetchStatus === "fetching";

  // Déjà connecté : on repart vers le tableau de bord. Sans ça,
  // signIn.password() échouerait avec « Session already exists ».
  useEffect(() => {
    if (isSignedIn) {
      router.replace("/");
    }
  }, [isSignedIn, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setError(null);

    const { error: signInError } = await signIn.password({
      identifier: email,
      password,
    });

    if (signInError) {
      setError(signInError.longMessage || signInError.message || "Email ou mot de passe incorrect");
      return;
    }

    if (signIn.status !== "complete") {
      setError(explainStatus(signIn.status));
      return;
    }

    // finalize() pose la session et navigue. Sans lui, la session n'est jamais
    // activée et le middleware renvoie aussitôt vers /login. La destination est
    // "/" — le tableau de bord est à la racine, il n'y a pas de /dashboard.
    const { error: finalizeError } = await signIn.finalize({
      navigate: () => router.push("/"),
    });

    if (finalizeError) {
      setError(finalizeError.longMessage || "Connexion impossible pour le moment.");
    }
  };

  // Une session est ouverte : l'effet ci-dessus redirige. On n'affiche rien
  // plutôt que de laisser apparaître un formulaire qui échouerait.
  if (isSignedIn) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-900 px-4 py-10">
      <div className="w-full max-w-sm">

        <div className="flex items-center justify-center gap-2.5 mb-6">
          <span className="h-8 w-8 rounded-lg bg-signal-500 text-white grid place-items-center text-sm font-bold shadow-card">
            P
          </span>

          <span className="text-lg font-semibold text-mist-50 tracking-tight">
            Cabinet
            <span className="text-signal-400">
              P&amp;L
            </span>
          </span>
        </div>

        <Card className="p-6">

          <h1 className="text-base font-semibold text-mist-50">
            Connexion
          </h1>

          <p className="text-13 text-mist-400 mt-1 mb-5">
            Accède à ton espace de pilotage.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">

            <Field label="Email">
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom@cabinet.fr"
              />
            </Field>

            <Field label="Mot de passe">
              <Input
                type="password"
                required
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

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Connexion…" : "Se connecter"}
            </Button>

          </form>

        </Card>
      </div>
    </div>
  );
}
