"use client";

import { useState } from "react";
import { Tabs } from "@/components/ui";
import ActuelTab from "./ActuelTab";
import EventTimeline from "./EventTimeline";

const TABS = [
  { key: "actuel", label: "Actuel" },
  { key: "rh", label: "RH" },
  { key: "suivi", label: "Suivi mission" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function CollaboratorTabs(props: {
  collaboratorId: string;
  month: string;
  current: any;
  history: { month: string; ca: number; cout: number }[];
  daysConsumption: Record<string, { jours: number; plafondAnnuel: number | null }>;
  rhEvents: any[];
  suiviEvents: any[];
}) {

  return (
    <div className="space-y-5">
<ActuelTab current={props.current} history={props.history} daysConsumption={props.daysConsumption} />
      
    </div>
  );
}
