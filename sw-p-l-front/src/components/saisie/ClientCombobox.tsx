"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { Check, ChevronDown } from "lucide-react";

export type ClientOption = { name: string; plafondAnnuel: number | null };

/**
 * Sélecteur de client avec suggestions.
 *
 * Remplace un <datalist> natif, dont le rendu est dessiné par le navigateur et
 * ignore complètement le thème de l'application. La saisie reste libre : le
 * champ `client` est une chaîne en base, pas une clé étrangère — on peut donc
 * taper un client ponctuel absent du référentiel.
 */
export default function ClientCombobox({
  value,
  options,
  onChange,
  placeholder = "Nom du client",
}: {
  value: string;
  options: ClientOption[];
  onChange: (name: string, matched: ClientOption | null) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const wrapper = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.name.toLowerCase().includes(q));
  }, [value, options]);

  // Fermeture au clic extérieur : sans ça la liste resterait ouverte en
  // travers des champs voisins.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function match(name: string): ClientOption | null {
    return options.find((o) => o.name.trim().toLowerCase() === name.trim().toLowerCase()) ?? null;
  }

  function select(option: ClientOption) {
    onChange(option.name, option);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      setHighlight((h) => {
        const next = e.key === "ArrowDown" ? h + 1 : h - 1;
        return (next + filtered.length) % Math.max(filtered.length, 1);
      });
      return;
    }
    if (e.key === "Enter" && open && filtered[highlight]) {
      e.preventDefault();
      select(filtered[highlight]);
      return;
    }
    if (e.key === "Escape") setOpen(false);
  }

  const selected = match(value);

  return (
    <div ref={wrapper} className="relative">
      <div className="relative">
        <input
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value, match(e.target.value));
            setHighlight(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          className={clsx(
            "w-full h-9 rounded-lg bg-ink-800 border text-sm text-mist-50 pl-3 pr-8",
            "placeholder:text-mist-400 outline-none",
            "transition-[border-color,box-shadow] duration-150",
            "hover:border-ink-500 focus:border-signal-500 focus:shadow-focus",
            selected ? "border-ink-600" : "border-ink-600"
          )}
        />
        <ChevronDown
          size={14}
          className={clsx(
            "absolute right-2.5 top-1/2 -translate-y-1/2 text-mist-400 pointer-events-none",
            "transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-30 mt-1 w-full min-w-[15rem] max-h-56 overflow-y-auto rounded-lg bg-ink-800 border border-ink-600 shadow-card py-1 animate-fade-in-up"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-13 text-mist-400">
              Aucun client déclaré ne correspond. La saisie libre reste possible.
            </p>
          ) : (
            filtered.map((o, i) => {
              const isSelected = selected?.name === o.name;
              return (
                <button
                  key={o.name}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => select(o)}
                  className={clsx(
                    "w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors",
                    i === highlight ? "bg-ink-700" : "bg-transparent"
                  )}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Check
                      size={13}
                      className={clsx("shrink-0 text-signal-500", !isSelected && "opacity-0")}
                    />
                    <span className="text-13 text-mist-100 truncate">{o.name}</span>
                  </span>

                  <span
                    className={clsx(
                      "shrink-0 text-xs font-mono tabular px-1.5 py-0.5 rounded",
                      o.plafondAnnuel
                        ? "text-mist-200 bg-ink-700 ring-1 ring-inset ring-ink-600"
                        : "text-mist-400"
                    )}
                  >
                    {o.plafondAnnuel ? `${o.plafondAnnuel} j` : "sans plafond"}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
