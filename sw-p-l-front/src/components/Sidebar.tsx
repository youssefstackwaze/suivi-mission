"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { clsx } from "clsx";
import { LayoutDashboard, Users, PencilLine, BarChart3, Settings, LogOut } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NAV_ITEMS, FEATURE_KEYS, type FeatureKey } from "@/lib/constants";

// L'icône est une décision d'affichage : elle reste ici plutôt que dans
// constants.ts, qui est aussi importé par des composants serveur.
//
// Partial : toutes les fonctionnalités ne sont pas des entrées de menu. Celles
// qui n'autorisent qu'une action — désactiver un collaborateur, par exemple —
// existent dans la matrice de Paramètres sans avoir de page ni d'icône.
const NAV_ICONS: Partial<Record<FeatureKey, LucideIcon>> = {
  [FEATURE_KEYS.DASHBOARD]: LayoutDashboard,
  [FEATURE_KEYS.RESSOURCES]: Users,
  [FEATURE_KEYS.SAISIE]: PencilLine,
  [FEATURE_KEYS.PNL]: BarChart3,
  [FEATURE_KEYS.EQUIPE_COMMERCIAL]: Users,
  [FEATURE_KEYS.EQUIPE_RH]: Users,
  [FEATURE_KEYS.PARAMETRES]: Settings,
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function Sidebar({
  allowedFeatures,
  userName,
  roleName,
  companySlug,
  companyName,
}: {
  allowedFeatures: string[];
  userName: string;
  roleName: string;
  companySlug: string;
  companyName: string;
}) {
  const { signOut } = useClerk();
  const { user } = useUser();

  // Nom et photo viennent de Clerk, qui détient le profil. Les props restent
  // le repli : elles sont rendues côté serveur, donc affichées immédiatement,
  // là où useUser() n'a rien tant que Clerk n'a pas chargé.
  const displayName = user?.fullName || userName;
  const avatarUrl = user?.hasImage ? user.imageUrl : null;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // La période choisie (mois + vue mensuelle/annuelle) suit l'utilisateur d'un
  // écran à l'autre : la navigation ne doit pas la réinitialiser.
  const carried = new URLSearchParams();
  const monthQuery = searchParams.get("month");
  const viewQuery = searchParams.get("view");
  if (monthQuery) carried.set("month", monthQuery);
  if (viewQuery === "annuel") carried.set("view", "annuel");
  const suffix = carried.toString() ? `?${carried.toString()}` : "";
  const allowedSet = new Set(allowedFeatures);
  const items = NAV_ITEMS.filter((item) => allowedSet.has(item.feature));

  return (
    <aside className="w-[15rem] shrink-0 border-r border-ink-600 bg-ink-900 flex flex-col">
      <div className="h-16 flex items-center px-5 shrink-0">
        <Link href={`/${companySlug}${suffix}`} className="flex items-center gap-2.5 group">
          <span className="h-7 w-7 rounded-lg bg-signal-500 text-white grid place-items-center text-xs font-bold shadow-card">
            P
          </span>
          <span className="font-semibold text-mist-50 tracking-tight text-[0.9375rem]">
            {companyName}
          </span>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-0.5">
        {items.map(({ href, label, feature }) => {
          const full = href === "/" ? `/${companySlug}` : `/${companySlug}${href}`;
          const active = href === "/" ? pathname === full : pathname.startsWith(full);
          const Icon = NAV_ICONS[feature] ?? LayoutDashboard;
          return (
            <Link
              key={href}
              href={`${full}${suffix}`}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "relative flex items-center gap-2.5 pl-3 pr-3 py-2 rounded-lg text-13 font-medium transition-colors",
                active
                  ? "bg-ink-800 text-mist-50 shadow-card ring-1 ring-ink-600"
                  : "text-mist-300 hover:bg-ink-700 hover:text-mist-100"
              )}
            >
              <Icon size={16} className={active ? "text-signal-500" : "text-mist-400"} />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}

        {items.length === 0 && (
          <p className="px-3 py-2 text-xs text-mist-400 leading-relaxed">
            Ton rôle n'a accès à aucune fonctionnalité pour l'instant. Demande à un manager de
            configurer les permissions.
          </p>
        )}
      </nav>

      <div className="p-3 border-t border-ink-600">
        <div className="flex items-center gap-2.5 px-1.5 py-1.5 mb-1">
          {avatarUrl ? (
            // <img> et non next/image : la photo est hébergée par Clerk, ce qui
            // imposerait de déclarer son domaine dans next.config.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              className="h-8 w-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="h-8 w-8 shrink-0 rounded-full bg-ink-700 text-mist-200 grid place-items-center text-xs font-semibold">
              {initials(displayName)}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-13 font-medium text-mist-100 truncate">{displayName}</p>
            <p className="text-xs text-mist-400 truncate">{roleName}</p>
          </div>
        </div>
        <button
          onClick={() => signOut({ redirectUrl: "/login" })}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-13 text-mist-300 hover:bg-ink-700 hover:text-mist-100 transition-colors focus-visible:outline-none focus-visible:shadow-focus"
        >
          <LogOut size={15} className="text-mist-400" /> Déconnexion
        </button>
      </div>
    </aside>
  );
}
