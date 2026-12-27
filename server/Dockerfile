FROM node:20-slim

# Install git and native build tools for better-sqlite3 fallback compilation
RUN apt-get update \
  && apt-get install -y --no-install-recommends git python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy lockfile and manifest first for layer caching
COPY package*.json ./
RUN npm ci --omit=dev

# Copy server source files
COPY . .

ENV NODE_ENV=production
ENV PORT=4000
ENV STORAGE_DIR=/data

EXPOSE 4000

CMD ["node", "index.js"]
