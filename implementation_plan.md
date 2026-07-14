# ShortForge AI — Implementation Plan (v3: Unified Next.js)

> Single Next.js 16 project: App Router pages for UI + API Routes for backend. MongoDB via Mongoose. No Python, no Docker.

## Key Architecture Change

> [!IMPORTANT]
> **Unified Next.js Project** — The entire application lives in one Next.js 16 project. Frontend pages use App Router. Backend logic uses Next.js API Route Handlers (`app/api/`). MongoDB is accessed via **Mongoose**. This eliminates the separate Python backend, Redis queue, and Procfile orchestration. Running `npm run dev` starts everything.

> [!WARNING]
> **External API Keys Required** — You'll need API keys for at least one LLM (OpenAI/Gemini), one TTS (ElevenLabs), and one image provider (DALL-E/Stability AI).

## Open Questions

> [!IMPORTANT]
> **Q1: Default AI Providers** — Which LLM, TTS, and image generation providers should be the launch defaults?

> [!NOTE]
> **Q2: MongoDB Connection** — We will use a MongoDB Atlas free tier (or local MongoDB if installed). Just need a connection string in `.env.local`.

---

## Project Structure

```
ShortsForge AI/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── (auth)/                   # Auth pages (login, register, forgot-password)
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   └── forgot-password/page.tsx
│   │   ├── (dashboard)/              # Authenticated pages
│   │   │   ├── layout.tsx            # Shell: sidebar + topbar
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── channels/
│   │   │   ├── videos/[id]/
│   │   │   │   ├── topics/page.tsx
│   │   │   │   ├── script/page.tsx
│   │   │   │   ├── factcheck/page.tsx
│   │   │   │   ├── voice/page.tsx
│   │   │   │   ├── scenes/page.tsx
│   │   │   │   ├── visuals/page.tsx
│   │   │   │   ├── captions/page.tsx
│   │   │   │   ├── render/page.tsx
│   │   │   │   ├── thumbnail/page.tsx
│   │   │   │   ├── seo/page.tsx
│   │   │   │   └── review/page.tsx
│   │   │   ├── schedule/page.tsx
│   │   │   ├── analytics/page.tsx
│   │   │   └── admin/page.tsx
│   │   ├── api/                      # Next.js API Route Handlers (backend)
│   │   │   └── v1/
│   │   │       ├── auth/
│   │   │       │   ├── register/route.ts
│   │   │       │   ├── login/route.ts
│   │   │       │   ├── refresh/route.ts
│   │   │       │   ├── logout/route.ts
│   │   │       │   └── google/callback/route.ts
│   │   │       ├── channels/
│   │   │       │   ├── route.ts            # GET (list), POST (create)
│   │   │       │   └── [id]/
│   │   │       │       ├── route.ts        # PATCH, DELETE
│   │   │       │       └── connect-youtube/route.ts
│   │   │       ├── topics/
│   │   │       │   └── [id]/accept/route.ts
│   │   │       ├── videos/
│   │   │       │   └── [id]/
│   │   │       │       ├── route.ts        # GET (full video)
│   │   │       │       ├── script/route.ts
│   │   │       │       ├── factcheck/route.ts
│   │   │       │       ├── voice/route.ts
│   │   │       │       ├── scenes/route.ts
│   │   │       │       ├── captions/route.ts
│   │   │       │       ├── render/route.ts
│   │   │       │       ├── seo/route.ts
│   │   │       │       ├── approve/route.ts
│   │   │       │       ├── reject/route.ts
│   │   │       │       └── uploads/route.ts
│   │   │       ├── jobs/[id]/route.ts
│   │   │       ├── analytics/route.ts
│   │   │       └── admin/
│   │   │           ├── providers/route.ts
│   │   │           ├── keys/route.ts
│   │   │           └── queues/route.ts
│   │   ├── layout.tsx                # Root layout
│   │   ├── page.tsx                  # Root redirect
│   │   └── globals.css
│   ├── lib/                          # Shared utilities
│   │   ├── db.ts                     # Mongoose connection singleton
│   │   ├── auth.ts                   # JWT helpers, password hashing
│   │   ├── api-client.ts             # Client-side Axios instance
│   │   ├── storage.ts                # Local file storage helpers
│   │   └── providers/                # AI provider adapters
│   │       ├── base.ts
│   │       ├── registry.ts
│   │       ├── llm/openai.ts
│   │       ├── tts/elevenlabs.ts
│   │       └── image/dalle.ts
│   ├── models/                       # Mongoose schemas
│   │   ├── User.ts
│   │   ├── Channel.ts
│   │   ├── Topic.ts
│   │   ├── Script.ts
│   │   ├── FactCheck.ts
│   │   ├── Voice.ts
│   │   ├── Scene.ts
│   │   ├── Asset.ts
│   │   ├── Video.ts
│   │   ├── SEOMetadata.ts
│   │   ├── Upload.ts
│   │   ├── Analytics.ts
│   │   ├── Job.ts
│   │   ├── AIProvider.ts
│   │   ├── APIKey.ts
│   │   ├── OAuthCredential.ts
│   │   └── AuditLog.ts
│   ├── services/                     # Business logic
│   │   ├── auth.service.ts
│   │   ├── channel.service.ts
│   │   ├── pipeline.service.ts
│   │   └── upload.service.ts
│   ├── components/                   # React components
│   │   ├── ui/                       # Design system primitives
│   │   ├── layout/                   # Shell, sidebar, topbar
│   │   ├── pipeline/                 # Pipeline stage components
│   │   └── charts/                   # Analytics charts
│   ├── hooks/                        # Custom hooks
│   ├── stores/                       # Zustand stores
│   │   └── auth.ts
│   └── types/                        # Shared TypeScript types
│       └── index.ts
├── public/
├── storage/                          # Local file storage (assets, temp)
│   ├── assets/
│   └── temp/
├── .env.local                        # Environment variables
├── .env.example
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## Build Status

> [!NOTE]
> **All 6 sprints completed.** `tsc --noEmit`, `eslint`, and `next build` all pass clean. 30+ API routes compiled. Google OAuth end-to-end flow working. SRS refactored to v3.0.

---

## Proposed Changes — Phased Build Order

### Sprint 1: Foundation & Auth ✅ COMPLETE

Migrate existing frontend auth pages into the unified project, add Mongoose models, and build API route handlers.

#### [MODIFY] `package.json`
Add dependencies: `mongoose`, `bcryptjs`, `jsonwebtoken`, `@types/jsonwebtoken`, `@types/bcryptjs`.

#### [NEW] `src/lib/db.ts`
Mongoose connection singleton using `MONGODB_URI` from `.env.local`. Caches connection across hot-reloads in dev.

#### [NEW] `src/lib/auth.ts`
JWT helpers: `createAccessToken`, `createRefreshToken`, `verifyToken`, `hashPassword`, `verifyPassword`. Uses `jsonwebtoken` + `bcryptjs`.

#### [NEW] `src/models/*.ts` (all Mongoose schemas)
Mongoose schemas for all 17 collections per SRS §7.2, with indexes and virtual `id` fields.

#### [NEW] `src/app/api/v1/auth/*/route.ts`
API routes: `register`, `login`, `refresh`, `logout`, `google/callback`. Each exports `POST` handler.

#### [MIGRATE] Auth UI pages
Move existing `(auth)/login`, `(auth)/register`, `(auth)/forgot-password` pages. Update imports from `@/lib/api-client` and `@/stores/auth`.

#### [MIGRATE] `src/lib/api-client.ts`, `src/stores/auth.ts`, `src/app/globals.css`
Move existing client utilities from the old frontend folder.

#### [DELETE] `backend/` directory
Remove the entire Python backend. All backend logic now lives in `src/app/api/` and `src/services/`.

#### [DELETE] `Procfile.dev`, `Makefile`
No longer needed — `npm run dev` runs everything.

#### [UPDATE] `.env.example`
Remove Python-specific vars. Keep: `MONGODB_URI`, `JWT_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, AI provider keys.

---

### Sprint 2: Channels & Dashboard ✅ COMPLETE

#### [NEW] `src/app/api/v1/channels/route.ts` + `[id]/route.ts`
CRUD + YouTube connect/disconnect API routes.

#### [NEW] `src/app/api/v1/dashboard/route.ts`
Dashboard KPI counts and in-progress videos.

#### [NEW] `src/app/(dashboard)/layout.tsx`
Authenticated shell: sidebar + topbar.

#### [NEW] Dashboard, Channels, and Channel Settings pages.

---

### Sprint 3: Content Pipeline — AI Stages ✅ COMPLETE

#### [NEW] `src/lib/providers/` — AI adapter layer
Provider abstraction with priority-based fallback.

#### [NEW] Pipeline API routes
`script/route.ts`, `factcheck/route.ts`, `voice/route.ts`, `scenes/route.ts`, `captions/route.ts`, `seo/route.ts`.

#### [NEW] Pipeline UI pages
Topics, Script Editor, Fact Checker, Voice, Scenes, Visuals, Captions.

#### [NEW] Job queue mechanism
API route creates a `Job` document in MongoDB with status `QUEUED`. A separate API route `/api/v1/jobs/process/route.ts` can be called by a cron (or Vercel Cron) to poll and process queued jobs.

---

### Sprint 4: Rendering, Thumbnail, SEO & Review ✅ COMPLETE

#### [NEW] Rendering logic (FFmpeg subprocess from Node.js)
#### [NEW] Review & Approval gate page and API routes

---

### Sprint 5: Upload, Scheduling & Analytics ✅ COMPLETE

#### [NEW] YouTube upload, scheduler, analytics sync API routes
#### [NEW] Schedule and Analytics UI pages

---

### Sprint 6: Admin Console & Polish ✅ COMPLETE

#### [NEW] Admin API routes and UI
#### Cross-cutting polish: error boundaries, skeletons, responsive, accessibility

---

## Verification Plan

### Automated Tests
```bash
npm run type-check && npm run lint
```

### Manual Verification
1. `npm run dev` → both UI and API routes work on `localhost:3000`
2. Auth flow: register → login → token refresh → logout
3. Full pipeline: topic → script → ... → review → approve
4. API docs: accessible at `/api/v1/` routes
