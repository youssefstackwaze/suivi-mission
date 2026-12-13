# =============================================================================
# Image de production — Next.js 14 + Prisma (deux clients) + Postgres
# =============================================================================
# Build en trois étages : dépendances, compilation, exécution. Seul le dernier
# part en production, ce qui évite d'y embarquer les devDependencies et les
# sources.
# =============================================================================

# --- 1. Dépendances ----------------------------------------------------------
FROM node:22-slim AS deps
WORKDIR /app

# Debian plutôt qu'Alpine : les moteurs Prisma sont liés à OpenSSL, et la libc
# musl d'Alpine demande une gymnastique de binaryTargets dont on se passe ici.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

# Les schémas Prisma sont copiés avant npm ci : le hook postinstall lance
# `prisma generate`, qui échouerait sans eux.
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# --- 2. Compilation ----------------------------------------------------------
FROM node:22-slim AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Le postinstall n'a généré que le client applicatif. Celui du schéma de
# contrôle a sa propre sortie (node_modules/.prisma/platform) et doit être
# généré explicitement, sinon l'import ".prisma/platform" ne résout rien.
RUN npx prisma generate \
    && npx prisma generate --schema prisma/platform/schema.prisma

# Les variables NEXT_PUBLIC_* sont inlinées dans le bundle client à la
# compilation : elles doivent être présentes ICI, pas seulement au démarrage.
# Elles ne sont pas secrètes — la clé publiable Clerk est visible du navigateur.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login
ARG NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY \
    NEXT_PUBLIC_CLERK_SIGN_IN_URL=$NEXT_PUBLIC_CLERK_SIGN_IN_URL \
    NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=$NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL

ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# --- 3. Exécution ------------------------------------------------------------
FROM node:22-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Utilisateur non privilégié : un serveur web n'a aucune raison d'être root.
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

# La sortie autonome embarque déjà le serveur et ses dépendances tracées.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Le client du schéma de contrôle vit sous une sortie personnalisée que le
# traçage de Next ne suit pas toujours : on le copie explicitement.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma

# prisma/ est lu À L'EXÉCUTION : createCompany() rejoue tenant-template.sql
# pour provisionner le schéma d'une nouvelle société. Les migrations servent
# aux mises à jour de schéma depuis le conteneur.
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

USER nextjs
EXPOSE 3000

# server.js est le point d'entrée produit par la sortie autonome.
CMD ["node", "server.js"]
