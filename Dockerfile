# ---- build stage: compile the React client ----
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---- runtime stage: Express + SSE API serving the built client ----
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/client/dist ./client/dist
COPY server ./server
COPY shared ./shared
# Cloud Run injects PORT; default 8080 in containers.
ENV PORT=8080
EXPOSE 8080
CMD ["npx", "tsx", "server/index.ts"]
