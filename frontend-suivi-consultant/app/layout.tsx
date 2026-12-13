import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { ClerkProvider, Show } from "@clerk/nextjs";
import StoreProvider from "@/components/StoreProvider";
import ToastProvider from "@/components/toast";
import UserLoader from "@/components/UserLoader";
import Sidebar from "@/components/sidebar";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Stackwaze — Suivi de missions",
  description: "Application de suivi de missions",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      >
        <body className="flex h-screen overflow-hidden bg-white">
          <Suspense fallback={null}>
            <StoreProvider>
              <ToastProvider>
                <UserLoader />

                {/* Barre latérale verticale : sur toutes les pages, seulement connecté */}
                <Show when="signed-in">
                  <Sidebar />
                </Show>

                {/* Colonne de droite : contenu de la page
                    (pt-14 sur mobile pour dégager la barre supérieure fixe) */}
                <div className="flex min-w-0 flex-1 flex-col overflow-y-auto pt-14 md:pt-6">
                  {children}
                </div>
              </ToastProvider>
            </StoreProvider>
          </Suspense>
        </body>
      </html>
    </ClerkProvider>
  );
}
