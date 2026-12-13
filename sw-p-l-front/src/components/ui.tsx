import { clsx } from "clsx";
import type {
  ReactNode,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  ButtonHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

// ---------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------

export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={clsx(
        "bg-ink-800 border border-ink-600 rounded-xl2 shadow-card",
        padded && "p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * En-tête de carte. Sur une carte `padded={false}` (typiquement une carte qui
 * contient un tableau pleine largeur), l'en-tête porte son propre padding et le
 * filet de séparation.
 */
export function CardHeader({
  title,
  description,
  action,
  bordered = false,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  bordered?: boolean;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "flex items-start justify-between gap-4",
        bordered ? "px-5 py-4 border-b border-ink-600" : "mb-4",
        className
      )}
    >
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-mist-50">{title}</h2>
        {description && <p className="text-13 text-mist-400 mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}

/** Titre d'écran. Une seule ligne de hiérarchie, posée en haut de chaque page. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-6 flex-wrap">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-mist-50">{title}</h1>
        {description && <p className="text-sm text-mist-400 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "subtle";
  size?: "sm" | "md";
}) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap",
        "transition-[background-color,border-color,box-shadow,color] duration-150",
        "focus-visible:outline-none focus-visible:shadow-focus",
        "disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none",
        size === "sm" ? "h-8 px-3 text-13" : "h-9 px-3.5 text-sm",
        variant === "primary" && "bg-signal-500 hover:bg-signal-400 text-white shadow-card",
        variant === "ghost" &&
          "bg-ink-800 hover:bg-ink-700 text-mist-100 border border-ink-600 shadow-card",
        variant === "subtle" && "bg-ink-700 hover:bg-ink-600 text-mist-100",
        variant === "danger" &&
          "bg-ink-800 hover:bg-negative-500/8 text-negative-400 border border-negative-500/30 shadow-card",
        className
      )}
      {...props}
    />
  );
}

/** Bouton icône carré — actions secondaires dans les en-têtes et les lignes. */
export function IconButton({
  className,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={clsx(
        "inline-flex items-center justify-center h-8 w-8 rounded-lg text-mist-400",
        "hover:bg-ink-700 hover:text-mist-100 transition-colors",
        "focus-visible:outline-none focus-visible:shadow-focus",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        className
      )}
      {...props}
    />
  );
}

// ---------------------------------------------------------------------------
// Formulaires
// ---------------------------------------------------------------------------

const fieldBase =
  "w-full rounded-lg bg-ink-800 border border-ink-600 text-sm text-mist-50 " +
  "transition-[border-color,box-shadow] duration-150 outline-none " +
  "hover:border-ink-500 focus:border-signal-500 focus:shadow-focus " +
  "disabled:bg-ink-900 disabled:text-mist-400 disabled:cursor-not-allowed";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={clsx(fieldBase, "h-9 px-3 placeholder:text-mist-400", className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={clsx(fieldBase, "px-3 py-2 placeholder:text-mist-400 resize-y", className)}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={clsx(
        fieldBase,
        "h-9 pl-3 pr-8 appearance-none bg-no-repeat cursor-pointer",
        // Chevron dessiné en data-URI : évite un wrapper et garde le composant
        // interchangeable avec <Input> partout où il est utilisé. Les espaces
        // sont encodés en %20 — une valeur arbitraire Tailwind ne peut pas en
        // contenir, elle serait coupée en plusieurs classes.
        "bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2216%22%20height=%2216%22%20fill=%22none%22%20stroke=%22%236B7488%22%20stroke-width=%222%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22%3E%3Cpath%20d=%22m4%206%204%204%204-4%22/%3E%3C/svg%3E')]",
        "bg-[position:right_0.625rem_center]",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex items-baseline justify-between gap-2 mb-1.5">
      <span className="block text-13 font-medium text-mist-300">{children}</span>
      {hint && <span className="text-xs text-mist-400">{hint}</span>}
    </label>
  );
}

/** Libellé + champ + message d'aide, pour aligner tous les formulaires. */
export function Field({
  label,
  hint,
  help,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <Label hint={hint}>{label}</Label>
      {children}
      {help && <p className="mt-1.5 text-xs text-mist-400">{help}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Signalétique
// ---------------------------------------------------------------------------

const badgeTones = {
  neutral: "bg-ink-700 text-mist-200 ring-ink-600",
  positive: "bg-positive-500/10 text-positive-400 ring-positive-500/25",
  negative: "bg-negative-500/10 text-negative-400 ring-negative-500/25",
  warn: "bg-warn-500/10 text-warn-500 ring-warn-500/25",
  signal: "bg-signal-500/10 text-signal-300 ring-signal-500/25",
} as const;

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof badgeTones;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium",
        "ring-1 ring-inset whitespace-nowrap",
        badgeTones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/** Pastille de couleur — légendes de graphiques, listes de catégories. */
export function Dot({ className }: { className?: string }) {
  return <span className={clsx("inline-block w-2 h-2 rounded-full shrink-0", className)} />;
}

// ---------------------------------------------------------------------------
// Indicateurs
// ---------------------------------------------------------------------------

export function StatCard({
  label,
  value,
  sub,
  tone = "neutral",
  icon,
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "neutral" | "positive" | "negative";
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={clsx("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-mist-400 uppercase tracking-[0.04em]">{label}</span>
        {icon && <span className="text-mist-400 shrink-0">{icon}</span>}
      </div>
      <span
        className={clsx(
          "text-[1.375rem] leading-tight font-semibold tabular font-mono",
          tone === "positive" && "text-positive-400",
          tone === "negative" && "text-negative-400",
          tone === "neutral" && "text-mist-50"
        )}
      >
        {value}
      </span>
      {sub && <span className="text-xs text-mist-400">{sub}</span>}
    </Card>
  );
}

/** Barre de proportion — répartitions de coûts, parts de CA. */
export function MeterBar({ value, className }: { value: number; className?: string }) {
  const width = Math.max(0, Math.min(100, value * 100));
  return (
    <div className="h-1.5 rounded-full bg-ink-700 overflow-hidden">
      <div
        className={clsx("h-full rounded-full bg-signal-500 transition-[width] duration-300", className)}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Navigation par onglets
// ---------------------------------------------------------------------------

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  return (
    <div className={clsx("border-b border-ink-600", className)} role="tablist">
      <div className="flex gap-6 -mb-px overflow-x-auto">
        {tabs.map((t) => {
          const active = t.key === value;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={active}
              onClick={() => onChange(t.key)}
              className={clsx(
                "relative py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors",
                "focus-visible:outline-none focus-visible:text-signal-300",
                active
                  ? "border-signal-500 text-mist-50"
                  : "border-transparent text-mist-400 hover:text-mist-100 hover:border-ink-500"
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tableaux — primitives partagées pour garder une densité identique partout
// ---------------------------------------------------------------------------

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={clsx("w-full text-sm border-collapse", className)}>{children}</table>
    </div>
  );
}

export function Th({
  children,
  className,
  numeric,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      className={clsx(
        "px-4 py-2.5 text-xs font-medium uppercase tracking-[0.04em] text-mist-400",
        "bg-ink-900 border-b border-ink-600",
        numeric ? "text-right" : "text-left",
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
  numeric,
  strong,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean; strong?: boolean }) {
  return (
    <td
      className={clsx(
        "px-4 py-2.5",
        numeric && "text-right tabular font-mono",
        strong ? "text-mist-50 font-medium" : "text-mist-200",
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}

// ---------------------------------------------------------------------------
// États vides
// ---------------------------------------------------------------------------

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 bg-ink-900 border border-dashed border-ink-600 rounded-xl2">
      {icon && (
        <div className="mb-4 h-10 w-10 rounded-full bg-ink-800 border border-ink-600 flex items-center justify-center text-mist-400">
          {icon}
        </div>
      )}
      <h3 className="text-mist-50 font-medium mb-1">{title}</h3>
      <p className="text-mist-400 text-sm max-w-sm mb-4 leading-relaxed">{description}</p>
      {action}
    </div>
  );
}
