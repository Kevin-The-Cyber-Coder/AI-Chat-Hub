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

### Authentication
- **Clerk Auth** (Replit-managed): `@clerk/react` + `@clerk/express`
- `clerkProxyMiddleware.ts` — Proxies Clerk API in production only
- `requireAuth.ts` — Express middleware for protected routes; `getUserId()` extracts Clerk user ID
- All conversations, messages, settings, stats are filtered by authenticated `userId`
- DB: `conversations` has `userId text` column (nullable for migration compatibility)

### Frontend Pages
- `/` — Landing (signed-out) OR Home (signed-in): model selector, suggested prompts, stats, recent activity
- `/sign-in/*?` — Clerk-powered sign-in with dark theme + branded logo
- `/sign-up/*?` — Clerk-powered sign-up with dark theme + branded logo
- `/chat/:id` — Chat: streaming SSE messages, markdown rendering, image rendering, feedback
- `/settings` — Settings: theme, default model, system prompt, toggles

### Frontend Components
- `chat-sidebar.tsx` — Collapsible sidebar: search, folders, conversations, pinning, UserButton
- `layout.tsx` — Wraps all pages with sidebar
- `theme-provider.tsx` — Dark/light/system theme
- `pages/landing.tsx` — Public landing page with hero, features grid, app mockup
- `pages/sign-in.tsx` — Sign-in page (Clerk `<SignIn routing="path">`)
- `pages/sign-up.tsx` — Sign-up page (Clerk `<SignUp routing="path">`)

### Backend Routes (all in `artifacts/api-server/src/routes/`)
- `conversations.ts` — CRUD for conversations (userId-scoped, requireAuth)
- `messages.ts` — SSE streaming chat via OpenAI (requireAuth); `/imagine` prefix → image generation
- `models.ts` — Hardcoded model list (gpt-5.4, gpt-5.2, gpt-5-mini, gpt-5-nano, o4-mini, o3)
- `folders.ts` — Conversation folders
- `settings.ts` — User settings persistence
- `stats.ts` — Usage statistics
- `files.ts` — File uploads
- `chat.ts` — Non-streaming chat endpoint
- `generate.ts` — Image generation via `POST /api/generate/image` (DALL-E, returns base64 PNG)

### Image Generation
- In chat: type `/imagine <prompt>` or click the sparkles button in the input
- Server detects `/imagine` prefix and calls `generateImageBuffer` from `@workspace/integrations-openai-ai-server/image`
- Returns base64 PNG as `data:image/png;base64,...` stored in message content
- Frontend detects `data:image/` prefix and renders `<img>` with a download button
- Images are persisted to the database in the message content field

### Key Libraries
- `react-markdown` + `remark-gfm` — Markdown rendering in chat
- `framer-motion` — Animations
- `@tanstack/react-query` — API state management
- `@clerk/react`, `@clerk/express`, `@clerk/themes` — Auth
- Orval-generated hooks from OpenAPI spec

### API Notes
- SSE streaming via `POST /api/conversations/:id/messages` with `{ stream: true }`
- Image generation: `POST /api/conversations/:id/messages` with `/imagine prompt` (non-streaming)
- OpenAI integration via `AI_INTEGRATIONS_OPENAI_BASE_URL` + `AI_INTEGRATIONS_OPENAI_API_KEY`
- After running codegen, `lib/api-zod/src/index.ts` must only contain `export * from "./generated/api"` (not the types barrel)
- Vite config: `tailwindcss({ optimize: false })` required to prevent Clerk CSS layer ordering issues
- CSS: `@layer theme, base, clerk, components, utilities;` must come before `@import "tailwindcss"` for Clerk
