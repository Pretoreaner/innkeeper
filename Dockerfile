# syntax=docker/dockerfile:1

# Construction sur l'architecture de la machine qui construit, même pour une image arm64 : le site
# compilé est du JavaScript identique partout, et better-sqlite3 embarque ses binaires précompilés
# pour toutes les plateformes (prebuilds/linux-x64.node, linux-arm64.node…), choisis au démarrage
# selon le processeur. Sans ça, l'image arm64 compile et teste le site sous émulation (QEMU),
# une dizaine de fois plus lentement.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
# npm lance node-gyp pour better-sqlite3 (présence d'un binding.gyp), même
# quand le binaire précompilé fourni dans le paquet est utilisé.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Contrôle des types (comme la CI) et tests automatisés à chaque construction : une image ne sort
# pas si l'un échoue. Sans le contrôle ici, une erreur de types passait le déploiement local et ne
# bloquait que l'image publiée (0.17.0).
# Deutscher Fork: RUN_TESTS=0 überspringt nur die Vitest-Tests (Typprüfung läuft immer),
# falls ein Test noch einen französischen Text erwartet.
ARG RUN_TESTS=1
# Sprache der Seite: übersetzt die Texte beim Bauen (src/i18n/README.md).
ARG INNKEEPER_LANG=de
ENV INNKEEPER_LANG=$INNKEEPER_LANG
RUN npm run check && if [ "$RUN_TESTS" = "1" ]; then npm test; fi && npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
# BODY_SIZE_LIMIT : adapter-node refuse les requêtes > 512 Ko par défaut ; il faut
# la place pour une bannière (4 Mo) et un logo (1 Mo) dans le même formulaire.
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/data/guilde.db \
    MIGRATIONS_DIR=/app/drizzle \
    BODY_SIZE_LIMIT=6M

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY drizzle ./drizzle
COPY scripts ./scripts

# Lisible par n'importe quel UID (compose peut imposer `user:`), quelles que
# soient les permissions des fichiers source.
RUN chmod -R a+rX /app \
 && mkdir /data /backups && chown node:node /data /backups
USER node
VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

CMD ["node", "build"]
