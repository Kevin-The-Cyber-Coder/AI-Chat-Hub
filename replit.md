# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## AI Chat Application

Full-featured AI chat app (ChatGPT/Claude-like) with:

### Artifacts
- **`artifacts/ai-chat`** — React+Vite frontend at `/`
- **`artifacts/api-server`** — Express 5 API server at `/api`

### Frontend Pages
- `/` — Home: model selector, suggested prompts, stats, recent activity
- `/chat/:id` — Chat: streaming SSE messages, markdown rendering, feedback
- `/settings` — Settings: theme, default model, system prompt, toggles

### Frontend Components
- `chat-sidebar.tsx` — Collapsible sidebar: search, folders, conversations, pinning
- `layout.tsx` — Wraps all pages with sidebar
- `theme-provider.tsx` — Dark/light/system theme

### Backend Routes (all in `artifacts/api-server/src/routes/`)
- `conversations.ts` — CRUD for conversations
- `messages.ts` — SSE streaming chat via OpenAI
- `models.ts` — Hardcoded model list (gpt-5.4, gpt-5.2, gpt-5-mini, gpt-5-nano, o4-mini, o3)
- `folders.ts` — Conversation folders
- `settings.ts` — User settings persistence
- `stats.ts` — Usage statistics
- `files.ts` — File uploads
- `chat.ts` — Non-streaming chat endpoint

### Key Libraries
- `react-markdown` + `remark-gfm` — Markdown rendering in chat
- `framer-motion` — Animations
- `@tanstack/react-query` — API state management
- Orval-generated hooks from OpenAPI spec

### API Notes
- SSE streaming via `POST /api/conversations/:id/messages` with `{ stream: true }`
- OpenAI integration via `AI_INTEGRATIONS_OPENAI_BASE_URL` + `AI_INTEGRATIONS_OPENAI_API_KEY`
- After running codegen, `lib/api-zod/src/index.ts` must only contain `export * from "./generated/api"` (not the types barrel)
