import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

// Pages accessibles sans être connecté
const estPublique = createRouteMatcher(['/', '/mot-de-passe-oublie'])

export default clerkMiddleware(async (auth, req) => {
  const { userId } = await auth()
  const path = req.nextUrl.pathname

  // Connecté → la page de login redirige directement vers le dashboard
  if (userId && path === '/') {
    return NextResponse.redirect(new URL('/dashboard', req.url))
  }

  // Non connecté sur une page protégée → retour au login
  if (!userId && !estPublique(req)) {
    return NextResponse.redirect(new URL('/', req.url))
  }
})

export const config = {
  matcher: [
    // Ignore les fichiers internes/statiques, sauf si présents en query params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Toujours exécuter pour les routes API
    '/(api|trpc)(.*)',
  ],
}
