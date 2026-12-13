"use client";

import { useState } from "react";
import { Tabs } from "@/components/ui";
import ProductionSection from "./ProductionSection";
import ChargesSection from "./ChargesSection";
import IndirectSection from "./IndirectSection";

const TABS = [
  { key: "production", label: "Production collaborateurs" },
  { key: "charges", label: "Charges directes" },
  { key: "indirect", label: "Charges indirectes (structure)" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function SaisieTabs({
  month,
  collaborators,
  contracts,
  charges,
  indirectEntries,
  clients,
  canManageCollaborators,
}: any) {
  const [tab, setTab] = useState<TabKey>("production");

  return (
    <div className="space-y-5">
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === "production" && <ProductionSection month={month} collaborators={collaborators} contracts={contracts} clients={clients} canManageCollaborators={canManageCollaborators} />}
      {tab === "charges" && <ChargesSection month={month} charges={charges} />}
      {tab === "indirect" && <IndirectSection month={month} indirectEntries={indirectEntries} />}
    </div>
  );
}
