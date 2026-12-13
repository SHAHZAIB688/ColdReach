FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/config/package.json packages/config/
COPY packages/shared/package.json packages/shared/
COPY packages/database/package.json packages/database/
COPY apps/worker/package.json apps/worker/

RUN npm ci --workspace=@coldreach/shared --workspace=@coldreach/database --workspace=@coldreach/worker --include-workspace-root

COPY tsconfig.json ./
COPY packages/config packages/config
COPY packages/shared packages/shared
COPY packages/database packages/database
COPY apps/worker apps/worker

RUN npm run db:generate \
  && npm run build --workspace=@coldreach/shared \
  && npm run build --workspace=@coldreach/database \
  && npm run build --workspace=@coldreach/worker

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/packages/database ./packages/database
COPY --from=builder /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist

USER node
CMD ["node", "apps/worker/dist/main.js"]
