import { Suspense } from "react";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { requireSession, getAllowedFeatures } from "@/lib/permissions";
import { getTenant } from "@/lib/tenant";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // getTenant() vérifie que l'utilisateur est bien membre de la société du
  // chemin, et lève un 404 sinon. Il passe avant requireSession(), qui lit
  // déjà dans le schéma de cette société.
  const tenant = await getTenant();
  const user = await requireSession();
  const allowed = await getAllowedFeatures(user.roleId);

  return (
    <div className="flex h-screen overflow-hidden bg-ink-950">
      <Suspense fallback={<div className="w-[15rem] shrink-0 bg-ink-900 border-r border-ink-600" />}>
        <Sidebar
          allowedFeatures={Array.from(allowed)}
          userName={user.name}
          roleName={user.roleName}
          companySlug={tenant.slug}
          companyName={tenant.companyName}
        />
      </Suspense>
      <div className="flex-1 flex flex-col min-w-0">
        <Suspense fallback={<div className="h-16 shrink-0 border-b border-ink-600" />}>
          <TopBar />
        </Suspense>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[76rem] px-8 py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
