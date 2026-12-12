FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @oya/api --include-workspace-root
COPY packages/shared packages/shared
COPY apps/api apps/api
ENV NODE_ENV=production PORT=4000
EXPOSE 4000
CMD ["npx", "tsx", "apps/api/src/index.ts"]
