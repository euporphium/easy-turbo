FROM node:24-alpine AS base
WORKDIR /app

ENV NODE_ENV=production

# Enable corepack to use pnpm
RUN corepack enable

# Install dependencies first for better layer caching
COPY package.json pnpm-lock.yaml ./
RUN corepack prepare pnpm@10 --activate \
  && pnpm install --frozen-lockfile --prod

# Copy application source
COPY src ./src

# Expose default port (can be overridden by PORT env)
EXPOSE 3000

# Start the server
CMD ["node", "src/server.js"]


