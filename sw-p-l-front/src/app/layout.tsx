import type { Metadata } from "next";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "P&L Mensuel — Cabinet de conseil IT",
  description: "Pilotage du P&L mensuel : production, charges, résultat, équipe.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
    <html lang="fr" className={`${inter.variable} ${plexMono.variable}`}>
      <head>
        {/* Restaure le masquage des montants AVANT le premier rendu. Le faire
            dans un useEffect afficherait les salaires en clair une fraction de
            seconde à chaque chargement — exactement ce que l'utilisateur
            cherche à éviter. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("pnl:mask-amounts")==="1")document.documentElement.dataset.masked="true"}catch(e){}`,
          }}
        />
      </head>
      <body className="font-sans antialiased bg-ink-950">{children}</body>
    </html>
    </ClerkProvider>
  );
}
