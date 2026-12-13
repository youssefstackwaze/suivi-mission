"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

/* ------------------------------------------------------------------ */
/* Système de notifications « toast » — sans dépendance, stylé Tailwind */
/*                                                                      */
/*   const { toast } = useToast();                                      */
/*   toast.error("Export impossible.");                                 */
/*   toast.success("Fiche exportée.");                                  */
/* ------------------------------------------------------------------ */

type ToastType = "error" | "success" | "info";
type ToastItem = { id: number; type: ToastType; message: string };

type ToastApi = {
  show: (message: string, type?: ToastType) => void;
  error: (message: string) => void;
  success: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): { toast: ToastApi } {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast doit être utilisé à l'intérieur de <ToastProvider>.");
  }
  return { toast: ctx };
}

const DUREE: Record<ToastType, number> = { error: 6000, success: 4000, info: 4000 };

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const close = useCallback((id: number) => {
    setToasts((liste) => liste.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message: string, type: ToastType = "info") => {
      const id = ++idRef.current;
      setToasts((liste) => [...liste, { id, type, message }]);
      window.setTimeout(() => close(id), DUREE[type]);
    },
    [close]
  );

  const api: ToastApi = {
    show,
    error: (m) => show(m, "error"),
    success: (m) => show(m, "success"),
    info: (m) => show(m, "info"),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onClose={close} />
    </ToastContext.Provider>
  );
}

const STYLE: Record<
  ToastType,
  { bord: string; accent: string; pastille: string; titre: string }
> = {
  error: {
    bord: "border-l-red-500",
    accent: "text-red-600",
    pastille: "bg-red-50",
    titre: "Erreur",
  },
  success: {
    bord: "border-l-emerald-500",
    accent: "text-emerald-600",
    pastille: "bg-emerald-50",
    titre: "Succès",
  },
  info: {
    bord: "border-l-indigo-500",
    accent: "text-indigo-600",
    pastille: "bg-indigo-50",
    titre: "Information",
  },
};

function ToastViewport({
  toasts,
  onClose,
}: {
  toasts: ToastItem[];
  onClose: (id: number) => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
      {toasts.map((t) => {
        const s = STYLE[t.type];
        return (
          <div
            key={t.id}
            role="alert"
            className={`animate-toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-l-4 border-gray-200 ${s.bord} bg-white px-4 py-3 shadow-lg ring-1 ring-black/5`}
          >
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${s.pastille} ${s.accent}`}
            >
              <Icone type={t.type} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-semibold ${s.accent}`}>{s.titre}</p>
              <p className="mt-0.5 break-words text-sm text-gray-700">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onClose(t.id)}
              aria-label="Fermer"
              className="-mr-1 -mt-1 shrink-0 rounded-md p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
            >
              <IconClose />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function Icone({ type }: { type: ToastType }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (type === "success") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.5 2.5 2.5 4.5-5" />
      </svg>
    );
  }
  if (type === "info") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 8h.01" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
