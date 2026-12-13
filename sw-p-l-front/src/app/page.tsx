import { redirect } from "next/navigation";
import { getMyCompany } from "@/lib/tenant";

// La racine n'affiche rien : chaque société vit sous son propre chemin. On
// aiguille l'utilisateur vers la sienne.
export default async function RootPage() {
  const company = await getMyCompany();

  // Authentifié mais rattaché à aucune société, et pas super-admin : seul le
  // super-administrateur peut le rattacher, depuis Paramètres → Sociétés.
  if (!company) {
    return (
      <div className="min-h-screen bg-ink-900 flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="text-base font-semibold text-mist-50">Aucune société</h1>
          <p className="text-13 text-mist-400 mt-2">
            Ton compte n&apos;est rattaché à aucune société. Demande au
            super-administrateur de te rattacher depuis Paramètres → Sociétés.
          </p>
        </div>
      </div>
    );
  }

  redirect(`/${company.slug}`);
}
