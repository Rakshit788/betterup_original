# BetterUp — Uptime Monitoring Platform

An open-source uptime monitoring system built as a **Turborepo monorepo**. BetterUp lets you create monitors that periodically ping your URLs, track response times, detect downtime incidents, and send real-time alerts via Discord webhooks.

---

## Architecture Overview

```
┌──────────┐      ┌──────────────┐      ┌──────────────────┐
│  Web App │      │   API Server │──────│   PostgreSQL DB  │
│ (Next.js)│      │  (Fastify)   │      └──────────────────┘
└──────────┘      └──────┬───────┘
                         │  enqueue jobs
                         ▼
                  ┌──────────────┐
                  │    Redis     │
                  │   (BullMQ)   │
                  └──┬───────┬───┘
                     │       │
              ┌──────▼──┐  ┌─▼──────────┐
              │Scheduler │  │  Workers   │
              │(cron sync│  │ ┌────────┐ │
              │ monitors)│  │ │Monitor │ │──── ping URLs & record results
              └──────────┘  │ │Worker  │ │
                            │ └────────┘ │
                            │ ┌────────┐ │
                            │ │ Alert  │ │──── send Discord notifications
                            │ │Worker  │ │
                            │ └────────┘ │
                            └────────────┘
```

**Flow:**
1. Users create monitors via the **API** (Fastify).
2. The **Scheduler** polls the database every 2 minutes, syncing active monitors into BullMQ repeatable jobs.
3. The **Monitor Worker** picks up jobs, pings the target URL, and writes `CheckResult` records. When a URL goes down, it creates an `Incident` and enqueues an alert. When it recovers, it resolves the incident and enqueues a recovery alert.
4. The **Alert Worker** processes alert jobs and sends notifications to **Discord** via webhooks.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Monorepo | [Turborepo](https://turborepo.com) + [pnpm](https://pnpm.io) workspaces |
| API | [Fastify](https://fastify.dev) (Node.js) |
| Frontend | [Next.js 16](https://nextjs.org) + React 19 |
| Database | [PostgreSQL 15](https://www.postgresql.org) + [Prisma ORM](https://www.prisma.io) |
| Job Queue | [BullMQ](https://docs.bullmq.io) + [Redis 7](https://redis.io) |
| Notifications | Discord Webhooks |
| Language | TypeScript 5.9 |
| Containers | Docker Compose |

---

## Project Structure

```
betterup/
├── apps/
│   ├── api/            # Fastify REST API server
│   ├── scheduler/      # Cron job that syncs monitors → BullMQ
│   ├── web/            # Next.js frontend
│   └── worker/         # BullMQ workers (monitor checker + alert sender)
│       └── src/
│           ├── monitor/    # Pings URLs, records UP/DOWN, manages incidents
│           ├── alert/      # Processes alert jobs (down / recovery)
│           └── discord/    # Discord webhook notification helper
│
├── packages/
│   ├── db/             # Prisma schema, migrations, and client
│   ├── queue/          # BullMQ queues & Redis connection (shared)
│   ├── ui/             # Shared React component library
│   ├── eslint-config/  # Shared ESLint configurations
│   └── typescript-config/ # Shared tsconfig presets
│
├── docker-compose.yml  # PostgreSQL, Redis, and all services
├── turbo.json          # Turborepo pipeline configuration
└── pnpm-workspace.yaml # pnpm workspace definition
```

---

## Database Schema

Managed by Prisma (`packages/db/prisma/schema.prisma`):

| Model | Purpose |
|-------|---------|
| **User** | Application users (email, name, password) |
| **Monitor** | URL monitors with configurable method, interval, timeout |
| **CheckResult** | Individual ping results (UP/DOWN, status code, response time) |
| **Incident** | Downtime incidents (start time, resolve time, reason) |
| **AlertLog** | Record of sent alerts per incident (channel, status) |

**Enums:** `CheckStatus` (UP, DOWN) · `AlertChannel` (EMAIL, WEBHOOK, SLACK) · `AlertStatus` (SENT, FAILED)

---

## API Endpoints

The Fastify API runs on port **3000** and provides:

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/monitors` | Create a new monitor |
| `GET` | `/monitors` | List all monitors for a user |
| `POST` | `/ping/:monitorId` | Manually enqueue a monitor check |
| `POST` | `/users` | Create a new user |
| `GET` | `/users` | List all users |

---

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **pnpm** 9+
- **Docker** & **Docker Compose** (for PostgreSQL and Redis)

### 1. Clone the repository

```bash
git clone <repository-url>
cd betterup
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Start infrastructure (PostgreSQL + Redis)

```bash
docker compose up postgres redis -d
```

### 4. Set up environment variables

Create a `.env` file in the root (or in each app that needs it):

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/betterstack_db
REDIS_URL=redis://localhost:6379
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/your-webhook-url
```

### 5. Run database migrations

```bash
cd packages/db
npx prisma migrate deploy
npx prisma generate
cd ../..
```

### 6. Start all services in development

```bash
pnpm dev
```

This runs all apps concurrently via Turborepo:
- **API** → `http://localhost:3000`
- **Web** → `http://localhost:3000` (Next.js dev server)
- **Scheduler** → Syncs monitors from DB to BullMQ
- **Workers** → Process monitor checks and alerts

To run workers individually:

```bash
# Monitor worker
cd apps/worker && pnpm monitor

# Alert worker
cd apps/worker && pnpm alert
```

---

## Running with Docker Compose (Full Stack)

To spin up the entire stack (DB, Redis, API, Scheduler, Worker) in containers:

```bash
docker compose up --build
```

This will:
1. Start **PostgreSQL** and **Redis**
2. Run **Prisma migrations** automatically (`db-migrate` service)
3. Start the **API**, **Scheduler**, and **Checker** (worker) services

---

## Development Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all apps in development mode |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Lint all packages |
| `pnpm format` | Format code with Prettier |
| `pnpm check-types` | Run TypeScript type checking |

---

## Shared Packages

### `@repo/db`
Prisma client and schema. Used by the API, scheduler, and workers to access PostgreSQL.

### `@repo/queue`
BullMQ queue definitions (`monitor-queue`, `alert-queue`) and shared Redis connection. Used by the API (to enqueue manual pings), scheduler (to schedule repeatable jobs), and workers (to process jobs).

### `@repo/ui`
React component library (`Button`, `Card`, `Code`) shared by the web frontend.

### `@repo/eslint-config`
Shared ESLint configurations for base TypeScript and Next.js projects.

### `@repo/typescript-config`
Shared `tsconfig.json` presets for consistent TypeScript settings across all packages.

---

## How Monitoring Works

1. **Monitor Creation** — A user creates a monitor via `POST /monitors` with a target URL, HTTP method, check interval, and timeout.

2. **Scheduling** — The scheduler service runs on startup and every 2 minutes, querying all active monitors and upserting BullMQ repeatable jobs based on each monitor's `intervalSeconds`.

3. **Health Checking** — The monitor worker picks up `check-monitor` jobs, sends an HTTP request to the target URL, and records results:
   - **UP** — Logs status code and response time. If any open incidents exist, resolves them and enqueues recovery alerts.
   - **DOWN** — Logs a failed check. Creates a new incident (if none is open) and enqueues a down alert.

4. **Alerting** — The alert worker processes `Down` and `incident-resolved` jobs, sending formatted messages to a Discord channel via webhook.

---

## License

ISC

You can build a specific package by using a [filter](https://turborepo.com/docs/crafting-your-repository/running-tasks#using-filters):

```
# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo build --filter=docs

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo build --filter=docs
yarn exec turbo build --filter=docs
pnpm exec turbo build --filter=docs
```

### Develop

To develop all apps and packages, run the following command:

```
cd my-turborepo

# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo dev

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo dev
yarn exec turbo dev
pnpm exec turbo dev
```

You can develop a specific package by using a [filter](https://turborepo.com/docs/crafting-your-repository/running-tasks#using-filters):

```
# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo dev --filter=web

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo dev --filter=web
yarn exec turbo dev --filter=web
pnpm exec turbo dev --filter=web
```

### Remote Caching

> [!TIP]
> Vercel Remote Cache is free for all plans. Get started today at [vercel.com](https://vercel.com/signup?/signup?utm_source=remote-cache-sdk&utm_campaign=free_remote_cache).

Turborepo can use a technique known as [Remote Caching](https://turborepo.com/docs/core-concepts/remote-caching) to share cache artifacts across machines, enabling you to share build caches with your team and CI/CD pipelines.

By default, Turborepo will cache locally. To enable Remote Caching you will need an account with Vercel. If you don't have an account you can [create one](https://vercel.com/signup?utm_source=turborepo-examples), then enter the following commands:

```
cd my-turborepo

# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo login

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo login
yarn exec turbo login
pnpm exec turbo login
```

This will authenticate the Turborepo CLI with your [Vercel account](https://vercel.com/docs/concepts/personal-accounts/overview).

Next, you can link your Turborepo to your Remote Cache by running the following command from the root of your Turborepo:

```
# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo link

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo link
yarn exec turbo link
pnpm exec turbo link
```

## Useful Links

Learn more about the power of Turborepo:

- [Tasks](https://turborepo.com/docs/crafting-your-repository/running-tasks)
- [Caching](https://turborepo.com/docs/crafting-your-repository/caching)
- [Remote Caching](https://turborepo.com/docs/core-concepts/remote-caching)
- [Filtering](https://turborepo.com/docs/crafting-your-repository/running-tasks#using-filters)
- [Configuration Options](https://turborepo.com/docs/reference/configuration)
- [CLI Usage](https://turborepo.com/docs/reference/command-line-reference)
