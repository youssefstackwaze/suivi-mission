"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import type { PnlResult } from "@/lib/pnl-engine";
import { formatEUR, formatMonthLabel } from "@/lib/format";

export default function TrendChart({ series }: { series: PnlResult[] }) {
  const data = series.map((s) => ({
    month: formatMonthLabel(s.month).replace(" ", "\n"),
    CA: Math.round(s.chiffreAffaireOperationnel),
    EBITDA: Math.round(s.ebitda),
    "Résultat net": Math.round(s.resultatNet),
  }));

  return (
    // montants-graphique : la courbe révèle les montants autant que les
    // étiquettes, on masque donc le graphique entier et non ses seuls axes.
    <div className="h-64 w-full montants-graphique">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4E8EF" vertical={false} />
          <XAxis dataKey="month" stroke="#6E7789" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis
            stroke="#6E7789"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${Math.round(v / 1000)}k`}
            width={40}
          />
          <Tooltip
            formatter={(value: number) => formatEUR(value)}
            contentStyle={{
              background: "#FFFFFF",
              border: "1px solid #DCE1EA",
              borderRadius: 8,
              fontSize: 12,
              boxShadow: "0 8px 24px -12px rgba(16,24,40,0.2)",
            }}
            labelStyle={{ color: "#1E2634" }}
          />
          <Line type="monotone" dataKey="CA" stroke="#4A5CE8" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="EBITDA" stroke="#0E8F65" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="Résultat net" stroke="#3A4355" strokeWidth={2} dot={false} strokeDasharray="4 3" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
