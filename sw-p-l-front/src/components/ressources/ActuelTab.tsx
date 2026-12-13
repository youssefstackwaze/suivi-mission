import { Card, CardHeader, StatCard, Badge } from "@/components/ui";
import { formatEUR } from "@/lib/format";
import CollaboratorHistoryChart from "./CollaboratorHistoryChart";

export default function ActuelTab({
  current,
  history,
  daysConsumption,
}: {
  current?: { ca: number; cout: number; marge: number; contracts: { type: string; missions: { client: string; tjm: number; jours: number; plafondAnnuel: number | null }[] }[] };
  history: { month: string; ca: number; cout: number }[];
  daysConsumption: Record<string, { jours: number; plafondAnnuel: number | null }>;
}) {
  let cumulCa = 0, cumulCout = 0;
  const rows = history.map((h) => {
    cumulCa += h.ca;
    cumulCout += h.cout;
    return { ...h, cumulCa, cumulCout };
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="CA ce mois" value={formatEUR(current?.ca ?? 0)} />
        <StatCard label="Coût ce mois" value={formatEUR(current?.cout ?? 0)} />
        <StatCard
          label="Marge ce mois"
          value={formatEUR(current?.marge ?? 0)}
          tone={(current?.marge ?? 0) >= 0 ? "positive" : "negative"}
        />
      </div>

      {current && current.contracts.length > 0 && (
        <Card padded={false}>
          <CardHeader bordered title="Missions du mois" description="Détail des jours facturés par contrat." />
          <div className="p-5 space-y-4">
            {current.contracts.map((c, i) => (
              <div key={i}>
                <Badge>{c.type}</Badge>
                <div className="mt-2.5 space-y-1.5">
                  {c.missions.map((m, j) => (
                    <div key={j} className="flex justify-between items-baseline gap-3 text-13">
                      <span className="text-mist-200 truncate">
                        {m.client} <span className="text-mist-400">· {m.tjm} € × {m.jours} j</span>
                      </span>
                      <span className="font-mono tabular text-mist-50 shrink-0">{formatEUR(m.tjm * m.jours)}</span>
                    </div>
                  ))}
                  {c.missions.length === 0 && (
                    <p className="text-13 text-mist-400">Aucune mission — interco ce mois-ci.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card padded={false}>
        <CardHeader
          bordered
          title="Jours facturés — cumul annuel"
          description="Consommation du plafond de jours, par client."
        />
        <div className="p-5 space-y-3.5">
          {Object.entries(daysConsumption).map(([client, d]) => {
            const pct = d.plafondAnnuel ? Math.min(100, (d.jours / d.plafondAnnuel) * 100) : 0;
            // Le seuil est une alerte de gestion, pas une décoration : au-delà
            // de 90 % du plafond, la mission risque de s'arrêter en cours de mois.
            const color = pct > 90 ? "bg-negative-500" : pct > 70 ? "bg-warn-500" : "bg-positive-500";
            return (
              <div key={client}>
                <div className="flex justify-between items-baseline gap-3 text-13 mb-1.5">
                  <span className="text-mist-200 truncate">{client}</span>
                  <span className="text-mist-400 tabular shrink-0">
                    {d.plafondAnnuel
                      ? `${d.jours} / ${d.plafondAnnuel} j — reste ${Math.max(0, d.plafondAnnuel - d.jours)} j`
                      : `${d.jours} j (pas de plafond défini)`}
                  </span>
                </div>
                {d.plafondAnnuel && (
                  <div className="h-1.5 rounded-full bg-ink-700 overflow-hidden">
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
          {Object.keys(daysConsumption).length === 0 && (
            <p className="text-13 text-mist-400">Aucune mission facturée sur l'année en cours.</p>
          )}
        </div>
      </Card>

      {rows.length > 0 && (
        <Card padded={false}>
          <CardHeader bordered title="Historique mensuel" description="CA et coût cumulés depuis le début du suivi." />
          <div className="p-5 pt-4">
            <CollaboratorHistoryChart rows={rows} />
          </div>
        </Card>
      )}
    </div>
  );
}
