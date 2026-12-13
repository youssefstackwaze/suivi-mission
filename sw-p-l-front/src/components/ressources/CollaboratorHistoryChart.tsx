"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { formatEUR, formatMonthLabel } from "@/lib/format";

export default function CollaboratorHistoryChart({ rows }: { rows: { month: string; cumulCa: number; cumulCout: number }[] }) {
  const data = rows.map((r) => ({ month: formatMonthLabel(r.month), "CA cumulé": Math.round(r.cumulCa), "Coût cumulé": Math.round(r.cumulCout) }));
  return (
    // montants-graphique : la courbe révèle les montants autant que les
    // étiquettes, on masque donc le graphique entier et non ses seuls axes.
    <div className="h-64 w-full montants-graphique">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="month" stroke="#6E7789" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#6E7789" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={40} />
          <Tooltip formatter={(v: number) => formatEUR(v)} contentStyle={{ background: "#FFFFFF", border: "1px solid #DCE1EA", borderRadius: 8, fontSize: 12, boxShadow: "0 8px 24px -12px rgba(16,24,40,0.2)" }} labelStyle={{ color: "#1E2634" }} />
          <Area type="monotone" dataKey="CA cumulé" stroke="#4A5CE8" fill="#4A5CE8" fillOpacity={0.12} strokeWidth={2} />
          <Area type="monotone" dataKey="Coût cumulé" stroke="#CF3239" fill="#CF3239" fillOpacity={0.08} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
