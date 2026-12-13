"use client";

import { useState } from "react";
import { useSignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Step = "email" | "code" | "password";

export default function ForgotPasswordForm() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState("");

  const isSubmitting = fetchStatus === "fetching";

  // Étape 1 : identifie le compte par e-mail et envoie le code de réinitialisation.
  async function envoyerCode(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!signIn) return;
    try {
      const { error: errIdent } = await signIn.create({ identifier: email });
      if (errIdent) {
        setFormError(parseClerkError(errIdent));
        return;
      }
      const { error: errCode } = await signIn.resetPasswordEmailCode.sendCode();
      if (errCode) {
        setFormError(parseClerkError(errCode));
        return;
      }
      setStep("code");
    } catch (err) {
      setFormError(parseClerkError(err));
    }
  }

  // Renvoyer un code (reste à l'étape « code »).
  async function renvoyerCode() {
    setFormError("");
    if (!signIn) return;
    try {
      const { error } = await signIn.resetPasswordEmailCode.sendCode();
      if (error) setFormError(parseClerkError(error));
    } catch (err) {
      setFormError(parseClerkError(err));
    }
  }

  // Étape 2 : vérifie le code (une seule fois) → passe à l'étape mot de passe.
  async function verifierCode(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!signIn) return;
    try {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code });
      if (error) {
        setFormError(parseClerkError(error));
        return;
      }
      setStep("password");
    } catch (err) {
      setFormError(parseClerkError(err));
    }
  }

  // Étape 3 : définit le nouveau mot de passe, puis connecte.
  async function definirMotDePasse(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!signIn) return;
    try {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password });
      if (error) {
        setFormError(parseClerkError(error));
        return;
      }
      await signIn.finalize({
        navigate: ({ session, decorateUrl }) => {
          if (session?.currentTask) return;
          const url = decorateUrl("/dashboard");
          if (url.startsWith("http")) window.location.href = url;
          else router.push(url);
        },
      });
    } catch (err) {
      setFormError(parseClerkError(err));
    }
  }

  function parseClerkError(err: unknown): string {
    const e = err as {
      status?: number;
      errors?: { code?: string; message?: string; longMessage?: string }[];
      message?: string;
    };
    if (e?.status === 429) {
      return "Trop de tentatives. Patiente quelques minutes puis réessaie.";
    }
    const first = e?.errors?.[0];
    return first?.longMessage ?? first?.message ?? e?.message ?? "Une erreur est survenue.";
  }

  const sousTitre =
    step === "email"
      ? "On t'envoie un code par e-mail"
      : step === "code"
        ? "Saisis le code reçu par e-mail"
        : "Choisis ton nouveau mot de passe";

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
      {/* En-tête violet */}
      <div className="bg-gradient-to-b from-purple-600 to-purple-500 px-6 py-8 text-center text-white sm:px-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Stackwaze" className="mx-auto mb-3 h-16 w-16" />
        <h1 className="text-2xl font-semibold">Mot de passe oublié</h1>
        <p className="text-sm text-purple-100">{sousTitre}</p>
      </div>

      {step === "email" && (
        <form onSubmit={envoyerCode} className="space-y-5 px-6 py-8 sm:px-8">
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
              Adresse e-mail professionnelle
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>
              </span>
              <input
                id="email" type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="prenom.nom@stackwaze.fr"
                className="w-full rounded-lg border border-gray-300 bg-gray-50 py-2.5 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
              />
            </div>
          </div>

          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <button
            type="submit" disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:opacity-60"
          >
            {isSubmitting ? "Envoi…" : "Envoyer le code"}
          </button>

          <p className="text-center text-sm text-gray-500">
            <Link href="/" className="font-medium text-purple-600 hover:underline">
              Retour à la connexion
            </Link>
          </p>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={verifierCode} className="space-y-5 px-6 py-8 sm:px-8">
          <p className="text-sm text-gray-500">
            Un code a été envoyé à <span className="font-medium text-gray-700">{email}</span>.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="code" className="block text-sm font-medium text-gray-700">
              Code de vérification
            </label>
            <input
              id="code" inputMode="numeric" required value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm tracking-widest text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
            />
          </div>

          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <button
            type="submit" disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:opacity-60"
          >
            {isSubmitting ? "Vérification…" : "Vérifier le code"}
          </button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button" onClick={renvoyerCode} disabled={isSubmitting}
              className="font-medium text-gray-500 hover:underline disabled:opacity-60"
            >
              Renvoyer le code
            </button>
            <button
              type="button"
              onClick={() => { setStep("email"); setCode(""); setFormError(""); }}
              className="font-medium text-purple-600 hover:underline"
            >
              Changer d&apos;e-mail
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={definirMotDePasse} className="space-y-5 px-6 py-8 sm:px-8">
          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              Nouveau mot de passe
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
              </span>
              <input
                id="password" type={showPassword ? "text" : "password"} required value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 8 caractères"
                className="w-full rounded-lg border border-gray-300 bg-gray-50 py-2.5 pl-10 pr-10 text-sm text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
              />
              <button
                type="button" onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600"
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
              </button>
            </div>
          </div>

          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <button
            type="submit" disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:opacity-60"
          >
            {isSubmitting ? "Enregistrement…" : "Définir le mot de passe"}
          </button>

          <p className="text-center text-sm text-gray-500">
            <Link href="/" className="font-medium text-purple-600 hover:underline">
              Retour à la connexion
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}
