"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { apiRequest } from "@/lib/api";

type Notification = {
  mission_id: string;
  consultant_id: string;
  consultant_nom: string;
  trigramme: string;
  client: string;
  ia: string;
  dernier_point: string | null;
  jours: number;
  seuil: number;
};

export default function NotificationsPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken({ template: "backend-test" });
        const { ok, data } = await apiRequest<Notification[]>("/notifications", token, {
          method: "GET",
        });
        if (!cancelled && ok && data) setNotifs(data);
      } catch {
        /* indisponible */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  return (
    <main className="flex-1 px-4 pb-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Fil d'ariane + titre */}
        <div>
          <p className="text-sm text-gray-400">
            Stackwaze <span className="px-1">/</span>
            <span className="text-gray-600"> Notifications</span>
          </p>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-gray-900">Notifications</h1>
            {notifs.length > 0 && (
              <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                {notifs.length}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Missions dont le point de suivi est en retard — un point de suivi doit être réalisé.
          </p>
        </div>

        {loading ? (
          <p className="py-16 text-center text-sm text-gray-400">Chargement…</p>
        ) : notifs.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
            <p className="text-sm text-gray-500">
              Aucune notification — tous les suivis sont à jour. 🎉
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifs.map((n) => (
              <div
                key={n.mission_id}
                className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-xs font-bold text-red-600">
                    {n.trigramme}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900">
                      {n.consultant_nom}
                      {n.client ? <span className="text-gray-400"> · {n.client}</span> : null}
                    </p>
                    <p className="text-sm text-amber-700">
                      {n.dernier_point
                        ? `Dernier point de suivi il y a ${n.jours} j (seuil ${n.seuil} j)`
                        : `Aucun point de suivi — mission démarrée il y a ${n.jours} j`}
                    </p>
                    <p className="text-xs text-gray-400">IA référent : {n.ia}</p>
                  </div>
                </div>
                <Link
                  href={`/consultants/${n.consultant_id}`}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Faire le point
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
