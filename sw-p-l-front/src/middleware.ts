import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { COMPANY_HEADER } from "@/lib/tenant-header";

// Seule la connexion est publique. /sign-up y figurait alors qu'aucune page
// d'inscription n'existe dans l'application : les comptes sont provisionnés
// depuis Paramètres → Utilisateurs, jamais en libre-service. La laisser
// ouverte revenait à exposer le portail hébergé de Clerk sur ce chemin.
const isPublicRoute = createRouteMatcher(["/login(.*)"]);

// Hors société : la connexion, l'aiguillage post-connexion et l'espace
// super-admin. Tout le reste vit sous /{societe}/...
const RESERVED_SEGMENTS = new Set(["login", "admin", "api", "trpc"]);

export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) return;

  const { userId, redirectToSignIn } = await auth();

  // redirectToSignIn() plutôt qu'une redirection construite à la main : Clerk
  // y attache l'état dont il a besoin (handshake de session, URL de retour) et
  // produit une réponse dont il peut encore modifier les en-têtes. Une
  // Response.redirect() maison lève « TypeError: immutable ».
  if (!userId) {
    return redirectToSignIn({ returnBackUrl: req.url });
  }

  // Premier segment du chemin = slug de la société. On le transmet en en-tête :
  // les server actions n'ont pas de params de route, l'en-tête est le seul
  // canal que pages et actions partagent. Le middleware tourne sur le runtime
  // Edge, donc aucune requête base ici — la vérification d'appartenance se
  // fait côté serveur dans getTenant().
  const segment = req.nextUrl.pathname.split("/")[1] ?? "";

  if (segment && !RESERVED_SEGMENTS.has(segment)) {
    const headers = new Headers(req.headers);
    headers.set(COMPANY_HEADER, segment);
    return NextResponse.next({ request: { headers } });
  }
});

export const config = {
  matcher: [
    "/((?!_next|.*\\..*).*)",
    "/(api|trpc)(.*)",
  ],
};
