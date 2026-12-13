import type { Config } from "tailwindcss";

// Direction visuelle : SaaS clair et aéré.
//
// Trois règles tiennent tout l'ensemble :
//   1. Le blanc porte la lecture. Les surfaces se distinguent par une bordure
//      fine, jamais par un aplat coloré ; l'ombre reste quasi invisible et ne
//      sert qu'à décoller les éléments flottants (menus, popovers).
//   2. Un seul accent — l'indigo `signal` — réservé aux actions et à l'état
//      actif. Le vert/rouge/ambre sont strictement réservés à la lecture de
//      performance (marge, EBITDA, alertes), jamais à la décoration.
//   3. Les chiffres sont en monospace tabulaire : ils s'alignent d'une ligne à
//      l'autre et se comparent d'un coup d'oeil.
//
// `ink` = échelle des surfaces (du fond de page aux bordures).
// `mist` = échelle des textes (du plus discret au plus fort).
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#FFFFFF", // fond de page
          900: "#F8FAFC", // surfaces secondaires (sidebar, topbar, champs)
          800: "#FFFFFF", // cartes
          700: "#EEF1F6", // survols, séparateurs, puces neutres
          600: "#DFE4EC", // bordures
          500: "#C3CBD9", // bordures appuyées, curseurs
        },
        mist: {
          400: "#6B7488", // texte discret
          300: "#525C6E", // libellés
          200: "#39424F", // texte secondaire
          100: "#1C2431", // texte courant
          50: "#0B0F17", // titres, chiffres clés
        },
        signal: {
          500: "#4A5CE8", // fond des actions primaires
          400: "#3B4CD4", // survol, liens
          300: "#3542BE", // texte sur fond teinté
        },
        positive: {
          500: "#12A277",
          400: "#0B8560",
        },
        negative: {
          500: "#DE4249",
          400: "#C62A31",
        },
        warn: {
          500: "#AA710C",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        // Volontairement discret : sur fond blanc, c'est la bordure qui définit
        // la carte, l'ombre ne fait que lui donner une assise.
        card: "0 1px 2px rgba(15,23,42,0.04)",
        pop: "0 4px 6px -2px rgba(15,23,42,0.05), 0 12px 32px -8px rgba(15,23,42,0.14)",
        focus: "0 0 0 3px rgba(74,92,232,0.16)",
      },
      borderRadius: {
        xl2: "0.75rem",
      },
      fontSize: {
        // Palier intermédiaire pour les interfaces denses (tableaux, libellés).
        "13": ["0.8125rem", { lineHeight: "1.25rem" }],
      },
      keyframes: {
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.18s ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
