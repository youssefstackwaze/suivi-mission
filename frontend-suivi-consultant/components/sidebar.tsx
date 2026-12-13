"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk, useAuth } from "@clerk/nextjs";
import { useAppSelector } from "@/lib/hooks";
import { apiRequest } from "@/lib/api";

/* --- Icônes (SVG inline, pas de dépendance) --- */
function IconDashboard() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  );
}
function IconUsers() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
function IconBriefcase() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="7" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  );
}
function IconShield() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  );
}
function IconBell() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}
function IconChevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
function IconLogout() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" x2="9" y1="12" y2="12" />
    </svg>
  );
}
function IconSettings() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconMenu() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number };

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: <IconDashboard /> },
  { href: "/consultants", label: "Consultant", icon: <IconUsers /> },
  { href: "/ingenieurs-affaires", label: "Ingénieur d'affaires", icon: <IconBriefcase /> },
  { href: "/notifications", label: "Notifications", icon: <IconBell /> },
  { href: "/administration", label: "Administration", icon: <IconShield /> },
];

export default function Sidebar() {
  const pathname = usePathname();
  const user = useAppSelector((s) => s.user.data);
  const statutUser = useAppSelector((s) => s.user.status);
  const { signOut } = useClerk();
  const { getToken, isLoaded, isSignedIn } = useAuth();

  // Tant que le rôle n'est pas chargé, on n'affiche pas de menu (sinon le menu
  // complet « super admin » apparaît une fraction de seconde avant le bon menu).
  const roleConnu = statutUser === "succeeded" && !!user;

  // Menu selon le rôle :
  // - super admin : tout ;
  // - ingénieur d'affaires : Tableau de bord, Consultant (il peut ajouter ses
  //   propres consultants) et Notifications. Il ne gère PAS les ingénieurs
  //   d'affaires ni l'administration (réservés au super admin) ;
  // - consultant : uniquement son propre dossier.
  const roleCourant = user?.role;
  const items: NavItem[] =
    roleCourant === "consultant"
      ? [
          {
            href: user ? `/consultants/${user.id}` : "/consultants",
            label: "Mes fiches de mission",
            icon: <IconBriefcase />,
          },
        ]
      : roleCourant === "business_engineer"
        ? navItems.filter(
            (i) =>
              i.href === "/dashboard" ||
              i.href === "/consultants" ||
              i.href === "/notifications"
          )
        : navItems;

  const [menuOpen, setMenuOpen] = useState(false);
  const [deconnexion, setDeconnexion] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Ferme le tiroir mobile à chaque changement de page
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Ferme le tiroir mobile avec la touche Échap
  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  // Nombre de notifications (badge) — rafraîchi au changement de page.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken({ template: "backend-test" });
        const { ok, data } = await apiRequest<unknown[]>("/notifications", token, {
          method: "GET",
        });
        if (!cancelled && ok && Array.isArray(data)) setNotifCount(data.length);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, pathname]);

  // Ferme le menu au clic en dehors
  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  async function handleDeconnexion() {
    setDeconnexion(true);
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      setDeconnexion(false);
    }
  }

  // Encart utilisateur alimenté par le store Redux (rempli par UserLoader)
  const fullName = user ? `${user.prenom} ${user.nom}` : "Chargement…";
  const role = user?.role ?? "";
  const initials = user
    ? `${user.prenom?.[0] ?? ""}${user.nom?.[0] ?? ""}`.toUpperCase()
    : "…";

  return (
    <>
      {/* Barre supérieure mobile (hamburger) — cachée à partir de md */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 border-b border-gray-200 bg-white px-4 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Ouvrir le menu"
          aria-expanded={mobileOpen}
          className="rounded-lg p-2 text-gray-600 transition-colors hover:bg-gray-100"
        >
          <IconMenu />
        </button>
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Stackwaze" className="h-8 w-8" />
          <span className="text-sm font-semibold tracking-tight text-gray-900">Stackwaze</span>
        </div>
      </div>

      {/* Fond assombri quand le tiroir est ouvert (mobile) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-full w-64 flex-col border-r border-gray-200/70 bg-white shadow-xl transition-transform duration-200 ease-out md:static md:z-auto md:translate-x-0 md:shadow-none ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
      {/* En-tête : logo + nom de l'app */}
      <div className="flex items-center gap-3 px-5 pb-4 pt-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Stackwaze" className="h-11 w-11" />
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-gray-900">Stackwaze</p>
          <p className="text-[11px] font-medium uppercase tracking-wider text-gray-400">
            Suivi de missions
          </p>
        </div>
        {/* Bouton fermer (mobile uniquement) */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          className="ml-auto rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 md:hidden"
        >
          <IconClose />
        </button>
      </div>

      <div className="mx-5 h-px bg-gray-100" />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
          Menu
        </p>
        <ul className="space-y-1">
          {!roleConnu
            ? Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="px-3 py-2.5">
                  <div className="h-5 w-full animate-pulse rounded bg-gray-100" />
                </li>
              ))
            : items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
            const badge = item.href === "/notifications" ? notifCount : item.badge;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  {/* barre d'accent de l'onglet actif */}
                  <span
                    className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-indigo-600 transition-opacity ${
                      active ? "opacity-100" : "opacity-0"
                    }`}
                  />
                  <span
                    className={`transition-colors ${
                      active ? "text-indigo-600" : "text-gray-400 group-hover:text-gray-600"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="flex-1">{item.label}</span>
                  {badge ? (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold text-white ${
                        item.href === "/notifications" ? "bg-red-500" : "bg-indigo-600"
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Encart utilisateur (données du store Redux) */}
      <div ref={menuRef} className="relative p-3">
        {/* Menu déroulant (au-dessus de la carte) */}
        {menuOpen && (
          <div className="absolute inset-x-3 bottom-full mb-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
            <Link
              href="/parametres"
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              <IconSettings />
              Paramètres
            </Link>
            <div className="h-px bg-gray-100" />
            <button
              type="button"
              onClick={handleDeconnexion}
              disabled={deconnexion}
              className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60"
            >
              <IconLogout />
              {deconnexion ? "Déconnexion…" : "Se déconnecter"}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="flex w-full items-center gap-3 rounded-xl border border-gray-200/70 bg-gray-50/60 px-3 py-2.5 text-left transition-colors hover:bg-gray-100"
        >
          <div className="relative shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-semibold text-white ring-2 ring-white">
              {initials}
            </div>
            {/* pastille « en ligne » */}
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold text-gray-900">{fullName}</p>
            {role && <p className="truncate text-xs text-gray-500">{role}</p>}
          </div>
          <span className={`text-gray-400 transition-transform ${menuOpen ? "-rotate-90" : ""}`}>
            <IconChevron />
          </span>
        </button>
      </div>
    </aside>
    </>
  );
}
