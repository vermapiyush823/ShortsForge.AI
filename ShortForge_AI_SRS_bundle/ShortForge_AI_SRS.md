# ShortForge AI — Software Requirements Specification

> **Build-ready spec (v3.0).** An AI-assisted platform for producing faceless short-form video — from
> topic research to scheduled upload — with a mandatory human review gate before any publish.
>
> **For the implementing agent:** This is the authoritative spec. Requirements use `FR-<MODULE>-<n>`
> (functional) and `NFR-<CATEGORY>-<n>` (non-functional) with MoSCoW priorities (`MUST` / `SHOULD` /
> `COULD`); **anything not marked for the MVP in Section 16 is out of scope for the first build.**
> Architecture, data-model, flow and state diagrams are inline **Mermaid**. UI wireframes are referenced as
> images under `assets/` and described in Section 6; build screens from the wireframe + the module's
> functional requirements. Implemented stack: Next.js 16 (App Router + API Routes), React 19, Tailwind v4,
> MongoDB/Mongoose, Zustand, Lucide icons. Start with Section 16.1 (MVP scope) and the data model (Section 7).

---

## 1. Introduction

### 1.1 Purpose

This document specifies the functional and non-functional requirements for **ShortForge AI**,
an AI-assisted platform that helps creators produce faceless short-form videos across multiple channels. It is
written to be *build-ready*: an engineering team should be able to implement the system, and a QA team
verify it, from this specification alone. It defines the modules, data model, APIs, AI workflows, video pipeline,
job processing, authentication, error handling, and deployment topology, and it separates MVP scope from later
phases.

### 1.2 Scope

ShortForge AI automates the repetitive parts of Shorts production — topic research, scripting, fact checking,
voice synthesis, scene planning, visual generation, caption generation, rendering, thumbnail and SEO generation,
scheduling, and analytics — while keeping a mandatory **human review gate** before anything is
published. The platform manages multiple YouTube channels per creator and exports assets for Instagram Reels and
TikTok where direct publishing is unavailable. It explicitly does *not* attempt fully autonomous publishing,
long-form editing, or live streaming.

### 1.3 Objectives & success metrics

| Objective | Measurable target (MVP) |
| --- | --- |
| Reduce manual effort | ≤ 5 minutes of active creator time from topic to approved video. |
| Improve production speed | End-to-end automated pipeline (excl. review) completes in ≤ 8 minutes at p90. |
| Rendering performance | Video render stage ≤ 5 minutes at p90 for a 60-second Short. |
| Multi-channel support | A single creator can operate ≥ 10 channels without degradation. |
| Creator control | 100% of publishes pass through an explicit approval action. |
| Reliability | ≥ 99% of jobs reach a terminal state without manual intervention. |

### 1.4 Definitions, acronyms & abbreviations

- **Short** — A vertical (9:16) video ≤ 60 seconds targeted at YouTube Shorts / Reels / TikTok.
- **Faceless** — Content that uses generated voice and visuals rather than a presenter on camera.
- **Pipeline** — The ordered set of generation stages that turn a topic into a finished video.
- **Job** — A unit of asynchronous work processed by a worker (e.g. `video.render`).
- **Asset** — A stored binary artifact (image, audio, video, thumbnail, subtitle file).
- **LLM / TTS** — Large Language Model / Text-to-Speech.
- **RBAC** — Role-Based Access Control.
- **LUFS** — Loudness Units Full Scale — audio loudness normalization target.

### 1.5 References

- YouTube Data API v3 — upload, thumbnails, analytics scopes.
- OAuth 2.0 (RFC 6749) for third-party authorization.
- RFC 7519 (JSON Web Tokens) for session tokens.
- FFmpeg documentation for encoding and filtergraph composition.
- WCAG 2.1 AA for the web application's accessibility baseline.

### 1.6 Document conventions

The key words **MUST**, **SHOULD**, and **COULD** follow MoSCoW
prioritization. Identifiers, endpoints, table names, and configuration keys are shown in `monospace`.
Diagrams are authoritative for structure; prose is authoritative for behavior. Where they appear to conflict, the
requirement statement (FR/NFR) governs.

## 2. Overall Description

### 2.1 Product perspective

ShortForge AI is a self-contained web application built as a single **Next.js 16** project. The frontend
uses the **App Router** with React 19 and Tailwind CSS v4. The backend runs as **Next.js API Route Handlers**
(versioned under `/api/v1/`). Data persistence uses **MongoDB** via **Mongoose 9**. Authentication is
handled via custom **JWT** (access + refresh tokens) with Google OAuth support. AI capabilities are accessed
through a provider abstraction layer with OpenAI (LLM + DALL-E) and ElevenLabs (TTS) as launch providers, with
env-var slots reserved for Gemini and Stability AI. State management on the client uses **Zustand** with
`localStorage` persistence. Running `npm run dev` starts the entire application — no separate backend server,
no queue worker process, no database migration tool required.

### 2.2 Product functions (summary)

- Authentication & account management (JWT + Google OAuth)
- Multi-channel management & YouTube linking
- Topic research & idea generation
- Script generation in multiple styles
- Automated fact checking of claims
- Voice synthesis (voice, accent, speed, emotion)
- Scene planning & visual generation
- Animated caption generation
- Video rendering & export (MP4)
- Thumbnail & SEO generation
- Mandatory review & approval
- Scheduling & upload management
- Cross-channel analytics
- Admin: providers, keys, queues, health

### 2.3 User classes & characteristics

| User class | Description | Technical level | Key needs |
| --- | --- | --- | --- |
| **Creator** | Owns channels; generates, reviews, schedules content; monitors analytics. | Low–medium | Speed, control, simple UI, quality output. |
| **Administrator** | Operates the platform: AI providers, API keys, queues, system health, usage & quotas. | High | Observability, cost control, resilience. |
| **System workers** | Non-human actors (AI/render workers, scheduler) that execute jobs. | n/a | Idempotency, retries, isolation. |

### 2.4 Operating environment

The client runs in evergreen desktop and mobile browsers (Chrome, Edge, Safari, Firefox; last two major
versions). The server runs as a **Next.js application** on Node.js 20+, deployed to Vercel (production) or
run locally via `npm run dev`. MongoDB is accessed via **MongoDB Atlas** (cloud) or a local instance.
FFmpeg is used locally for video rendering during development; production rendering uses a serverless or
container-based compute environment with FFmpeg installed.

### 2.5 Design & implementation constraints

- All traffic MUST use HTTPS/TLS 1.2+; third-party credentials MUST be encrypted at rest.
- Long-running work MUST be asynchronous (job-based); HTTP requests MUST NOT block on generation.
- External provider calls MUST be isolated behind adapters with timeouts, retries and fallback.
- Publishing MUST require explicit human approval (no auto-publish in any tier for MVP).
- The entire application MUST run as a single Next.js project — no separate backend servers.

### 2.6 Assumptions & dependencies

- Creators hold their own YouTube accounts and grant upload scope via OAuth.
- External AI providers expose HTTP APIs with usable rate limits and predictable pricing.
- Instagram/TikTok direct publishing may be unavailable; the platform provides downloadable exports instead.
- Generated content is the creator's responsibility; the review gate is the compliance control.

## 3. System Architecture

### 3.1 High-level architecture

The system is a unified **Next.js 16** application with three logical tiers: a client tier (React 19 SPA
with Zustand state), an API tier (Next.js API Route Handlers under `/api/v1/`), and a data tier (MongoDB via
Mongoose). AI provider calls are made server-side from API route handlers using raw `fetch` to external HTTP
APIs. There is no separate backend server, no Redis queue, and no container orchestration — `npm run dev`
starts everything.

**Figure — High-level system architecture. Synchronous request paths are solid; external provider calls are dashed.**

```mermaid
flowchart TB
  subgraph Client["Client Tier"]
    web["Next.js 16 Web App\nReact 19 · Tailwind v4 · Zustand"]
  end
  subgraph API["API Tier (Next.js API Routes)"]
    auth["Auth Routes\nJWT + Google OAuth"]
    routes["Pipeline Routes\n/videos/[id]/*"]
    admin["Admin Routes\n/providers, /keys, /queues"]
  end
  subgraph Data["Data Tier"]
    mongo[("MongoDB Atlas\nMongoose 9 ODM")]
  end
  subgraph Ext["External Providers"]
    openai["OpenAI\nGPT-4o-mini + DALL-E 3"]
    eleven["ElevenLabs\nTTS"]
    yt["YouTube Data API\nUpload + Analytics"]
  end
  web -->|"HTTP (JWT)"| auth
  web -->|"HTTP (JWT)"| routes
  web -->|"HTTP (JWT, admin)"| admin
  auth --> mongo
  routes --> mongo
  admin --> mongo
  routes -.-> openai
  routes -.-> eleven
  routes -.-> yt
```

### 3.2 Component breakdown

| Component | Responsibility | Scaling |
| --- | --- | --- |
| Web app (Next.js 16) | UI, client-side state (Zustand), App Router pages. | Static export served via CDN/Vercel. |
| API Routes (`/api/v1/`) | REST endpoints, validation, auth (JWT), pipeline orchestration, DB access. | Serverless functions (Vercel) or single Node.js process. |
| Auth module | Password hashing (bcryptjs), JWT issuance/verification, Google OAuth callback. | Part of API Routes. |
| Provider registry | Factory pattern resolving active AI providers by env var availability with fallback. | Stateless; per-request. |
| AI adapters | OpenAI (LLM + DALL-E), ElevenLabs (TTS) — typed interfaces with timeout/retry. | Stateless; called per pipeline stage. |
| MongoDB (Mongoose 9) | System of record for all structured data: users, channels, videos, jobs, assets, etc. | MongoDB Atlas (managed, auto-scaling). |
| Job model | In-database job queue (`jobs` collection) for async pipeline stages. | Processed synchronously by API routes; no separate worker process. |

### 3.3 Technology stack

| Layer | Choice | Version / Notes |
| --- | --- | --- |
| Framework | Next.js | 16.2.10 (App Router) |
| UI | React | 19.2.4 |
| Language | TypeScript | ^5 |
| Styling | Tailwind CSS | v4 (via `@tailwindcss/postcss`) |
| State | Zustand | ^5.0.14 (with `persist` middleware, localStorage) |
| HTTP client | Axios | ^1.18.1 (interceptors for JWT injection + auto-refresh) |
| Icons | Lucide React | ^1.24.0 |
| Database | MongoDB via Mongoose | ^9.7.4 (MongoDB Atlas) |
| Auth | jsonwebtoken + bcryptjs | ^9.0.3 / ^3.0.3 |
| AI — LLM | OpenAI | GPT-4o-mini (raw fetch to `/v1/chat/completions`) |
| AI — Image | OpenAI | DALL-E 3 (raw fetch to `/v1/images/generations`) |
| AI — TTS | ElevenLabs | (raw fetch to `/v1/text-to-speech/{voiceId}`) |
| AI — reserved | Google Gemini, Stability AI | Env vars configured; adapters not yet implemented |
| Rendering | FFmpeg | Local subprocess via Node.js `child_process` |

### 3.4 Deployment view

The application deploys as a single **Next.js** project to **Vercel** (production) or runs locally via
`npm run dev`. MongoDB Atlas provides the managed database. No Redis, no S3, no container orchestration.
No separate worker processes — pipeline stages execute synchronously within API route handlers.

**Figure — Deployment topology: single Next.js project + managed MongoDB.**

```mermaid
flowchart TB
  user(["Creator / Admin Browser"])
  subgraph Vercel["Vercel Platform"]
    edge["Edge Network / CDN"]
    fn["Serverless Functions\n(API Routes)"]
    static["Static Assets\n(React bundles)"]
  end
  subgraph Atlas["MongoDB Atlas"]
    mongo[("MongoDB Cluster\n短期 forge database")]
  end
  ext["External APIs\n(OpenAI · ElevenLabs · YouTube)"]
  user --> edge
  edge --> static
  edge --> fn
  fn --> mongo
  fn -.-> ext
```

### 3.5 Environments

| Environment | Purpose | Notes |
| --- | --- | --- |
| Development | Local | `npm run dev`; local or Atlas MongoDB; low/no AI quotas. |
| Production | Live | Vercel deployment; MongoDB Atlas; full AI provider quotas. |

## 4. Functional Requirements

Requirements are grouped by module. Each module states its purpose, its numbered requirements
with priority, business rules, and representative acceptance criteria. Modules 4.4–4.13 correspond to the
generation pipeline stages orchestrated per video (Section 11).

### 4.1 Authentication & Account Management

Handles sign-up, sign-in, session management and account recovery. Supports email/password and Google login.

- **FR-AUTH-1** `MUST` — The system shall allow a user to register with email and password. Passwords shall be stored using bcryptjs and never in plaintext.
  - **AC:** Given a new email and a password meeting policy, when the user submits registration, then an account is created and the password hash is stored (never the raw password).

- **FR-AUTH-2** `MUST` — The system shall support sign-in with Google via OAuth 2.0, linking by verified email to an existing account where one exists.

- **FR-AUTH-3** `MUST` — The system shall issue a short-lived access token (≤ 30 min) and a longer-lived refresh token (≤ 30 days) on successful authentication, and support token refresh and revocation (logout).
  - **AC:** Given a valid refresh token, when it is presented to the refresh endpoint, then a new access token is returned; when the user logs out, then the refresh token is revoked and can no longer be used.

- **FR-AUTH-4** `SHOULD` — The system shall provide a "forgot password" page (UI placeholder for future email-based reset).

- **FR-AUTH-5** `SHOULD` — The system shall lock or throttle an account after repeated failed sign-in attempts and log the event for review.

**Business rules**

- Email is the unique account key; a Google identity links to at most one account.
- Access tokens expire in ≤ 30 minutes; refresh tokens in ≤ 30 days and rotate on use.
- The `GET /api/v1/auth/me` endpoint returns the current user from a valid access token.

### 4.2 Dashboard

The creator's landing surface: a summary of channels, work in progress, scheduled and published videos, and headline analytics.

- **FR-DASH-1** `MUST` — The dashboard shall display counts for channels, videos pending review, scheduled uploads, and videos published in the last 30 days.

- **FR-DASH-2** `MUST` — The dashboard shall show videos currently in the pipeline with their current stage and progress.

- **FR-DASH-3** `SHOULD` — The dashboard shall surface a recent-activity feed (approvals, uploads, failures, syncs) and provide a one-click entry to create a new video.

### 4.3 Channel Management

Create and configure channels, connect them to YouTube, and set per-channel defaults and upload schedules.

- **FR-CHAN-1** `MUST` — The system shall let a creator create, edit and delete channels, each with a name, niche and description.

- **FR-CHAN-2** `MUST` — The system shall connect a channel to a YouTube account via OAuth with upload scope, storing encrypted credentials, and shall show connection status (connected / needs reconnect / not linked).
  - **AC:** Given a channel without a YouTube link, when the creator completes the YouTube consent flow, then a refresh token is stored encrypted and the channel shows "Connected".

- **FR-CHAN-3** `MUST` — The system shall let a creator define an upload schedule per channel (frequency and time), used by the scheduler for automatic upload timing.

- **FR-CHAN-4** `SHOULD` — The system shall let a creator set channel defaults (voice, visual style, script style) applied to new videos.

- **FR-CHAN-5** `SHOULD` — Deleting a channel shall soft-delete it and its content, retaining analytics history for a configurable retention window.

**Business rules**

- A channel MUST be connected and verified before an upload can be scheduled to it.
- Revoked or expired YouTube tokens set the channel to "needs reconnect" and pause its scheduled uploads.

### 4.4 Topic Generator

Generates ranked content ideas for a channel's niche; the creator accepts one to start a video.

- **FR-TOP-1** `MUST` — The system shall generate a configurable number of topic ideas for a given niche, each with a title/angle, keywords, and a relevance score.

- **FR-TOP-2** `MUST` — The creator shall be able to regenerate, accept, or reject topics. Accepting a topic creates a draft video and advances to scripting.

- **FR-TOP-3** `SHOULD` — Topic generation should incorporate lightweight trend/keyword signals and avoid recently used topics for the same channel.

### 4.5 Script Generator

Produces a 30–60 second script in a selectable style, with a strong hook and a call to action.

- **FR-SCR-1** `MUST` — The system shall generate a script for an accepted topic, targeting a configurable duration (default 45s) and returning estimated word count and duration.

- **FR-SCR-2** `MUST` — The creator shall be able to choose a style (e.g. punchy/hook-led, educational, storytelling) and edit the script text directly, with edits versioned.

- **FR-SCR-3** `SHOULD` — The system shall compute readability and hook-strength indicators to guide the creator.

AC: Given an accepted topic and a chosen style, when the creator requests a script, then a script of estimated 30–60s is returned with a hook line first and a CTA last.

### 4.6 Fact Checker

Extracts factual claims from the script and flags those that are uncertain or need review.

- **FR-FACT-1** `MUST` — The system shall extract discrete claims from the script and assign each a verdict (verified / needs review / unsupported) with a confidence value and, where possible, references.

- **FR-FACT-2** `MUST` — Claims below a configurable confidence threshold shall be flagged and surfaced to the creator before voice generation.

- **FR-FACT-3** `SHOULD` — The creator shall be able to edit the script from the fact-check screen and re-run the check.

> **Note:** The fact checker is an assistive signal, not a guarantee. The human review gate (4.14) remains the authoritative control on accuracy.

### 4.7 Voice Generator

Synthesizes narration from the approved script with selectable voice characteristics.

- **FR-VOX-1** `MUST` — The system shall synthesize narration audio for the script, supporting multiple voices, accents, speed, and emotional tone.

- **FR-VOX-2** `MUST` — The generated audio shall be stored as an asset with duration metadata and be previewable before acceptance.

- **FR-VOX-3** `SHOULD` — The system shall normalize loudness (target ≈ −14 LUFS) for platform consistency.

### 4.8 Scene Planner

Breaks the script into timed scenes, each with a visual prompt and visual type.

- **FR-SCN-1** `MUST` — The system shall segment the script/narration into ordered scenes with start/end timings aligned to the audio.

- **FR-SCN-2** `MUST` — Each scene shall carry a visual prompt and a visual type (AI image, AI video, or stock footage) that the creator can edit.

### 4.9 Visual Generator

Produces candidate visuals per scene from prompts, or suggests stock footage.

- **FR-VIS-1** `MUST` — The system shall generate one or more candidate visuals per scene in 9:16 aspect ratio from the scene prompt, and let the creator select or regenerate.

- **FR-VIS-2** `SHOULD` — The system shall support AI images, AI video clips, and stock-footage suggestions as visual sources per scene.

- **FR-VIS-3** `SHOULD` — Selected visuals shall be stored as assets referenced by their scene.

### 4.10 Subtitle / Caption Generator

Generates animated, time-aligned captions with highlighted keywords.

- **FR-CAP-1** `MUST` — The system shall generate word- or phrase-level timed captions aligned to the narration.

- **FR-CAP-2** `SHOULD` — The system shall support caption styling (font, highlight color, position) and keyword emphasis, with a live preview.

### 4.11 Video Renderer

Composes visuals, narration, music and captions into a final MP4.

- **FR-REN-1** `MUST` — The system shall render a 1080×1920 H.264 MP4 combining scene visuals, narration, optional background music, and burned-in captions per the scene timeline.

- **FR-REN-2** `MUST` — Rendering shall run asynchronously as a job with progress reporting and shall store the final video as an asset.

- **FR-REN-3** `SHOULD` — A post-render QC step shall verify duration, resolution and loudness, failing the job for retry if out of bounds.

AC: Given approved scene assets and narration, when the render job runs, then a valid ≤60s 9:16 MP4 is produced and its QC checks pass, at p90 within 5 minutes.

### 4.12 Thumbnail Generator

- **FR-THU-1** `SHOULD` — The system shall generate multiple thumbnail concepts (1280×720) with an optional headline overlay, from which the creator selects one.

- **FR-THU-2** `COULD` — The system could provide safe-zone and click-through guidance for thumbnails.

### 4.13 SEO Generator

- **FR-SEO-1** `MUST` — The system shall generate a title, description, and hashtags/keywords appropriate to the platform and channel niche.

- **FR-SEO-2** `SHOULD` — Generated titles/descriptions shall respect platform length limits and be editable before publish.

### 4.14 Review Screen (approval gate)

The mandatory control point where the creator previews the video and approves or rejects it.

- **FR-REV-1** `MUST` — The system shall present a preview of the rendered video together with editable title, script, and generated assets before publish.

- **FR-REV-2** `MUST` — The creator shall be able to regenerate any individual asset (voice, visuals, captions, thumbnail, SEO) from the review screen without restarting the pipeline.

- **FR-REV-3** `MUST` — No video shall be uploaded or scheduled unless it has been explicitly approved on the review screen.
  - **AC:** Given a video in PENDING_REVIEW, when the creator clicks Approve, then and only then may an upload job be created; when they click Reject, the video returns to an editable state and no upload is possible.

### 4.15 Upload Manager & Scheduler

- **FR-UP-1** `MUST` — The system shall schedule and upload approved videos to YouTube Shorts via the YouTube Data API at the channel's scheduled time or a creator-chosen time.

- **FR-UP-2** `MUST` — For platforms without direct publishing (Instagram Reels, TikTok), the system shall produce a downloadable export with suggested caption/SEO.

- **FR-UP-3** `SHOULD` — The scheduler shall provide a calendar view of upcoming and past uploads across channels and platforms, with per-item status.

- **FR-UP-4** `MUST` — Failed uploads shall be retried with backoff and, on final failure, surfaced with an actionable error and preserved for manual retry.

### 4.16 Analytics

- **FR-AN-1** `MUST` — The system shall periodically fetch per-video metrics (views, watch time, likes, comments, shares, subscribers gained, and revenue where available) and store them for trend reporting.

- **FR-AN-2** `SHOULD` — Analytics shall be viewable per channel and aggregated across channels, over a selectable date range, with top-performing videos highlighted.

### 4.17 Administrator Console

- **FR-ADM-1** `MUST` — Administrators shall manage AI providers (LLM/TTS/image/video), including enabling/disabling and setting priority/fallback order.

- **FR-ADM-2** `MUST` — Administrators shall manage API keys (encrypted) and view usage against quotas.

- **FR-ADM-3** `MUST` — Administrators shall monitor queue health (queued/running/failed/dead-letter) and system health, and requeue or cancel jobs.

- **FR-ADM-4** `SHOULD` — Administrators shall view an audit log of security- and content-relevant actions.

## 5. User Stories & Use Cases

### 5.1 Personas

| Persona | Profile | Goals | Frustrations |
| --- | --- | --- | --- |
| **Maya — solo creator** | Runs 3 faceless channels part-time. | Publish consistently without spending hours editing. | Editing tools are slow; ideas dry up. |
| **Dev — scale creator** | Operates 10+ niche channels as a business. | Volume and repeatability across channels. | Managing many pipelines and schedules. |
| **Sam — administrator** | Operates the platform for a team. | Keep providers healthy and costs predictable. | Silent failures; runaway API spend. |

### 5.2 User stories by epic

#### Epic A — Channel setup

- As a creator, I want to create a channel and connect it to YouTube so that approved videos can be uploaded.
- As a creator, I want to set an upload schedule and defaults so that new videos inherit sensible settings.

#### Epic B — Content creation

- As a creator, I want AI-generated topic ideas so that I never start from a blank page.
- As a creator, I want a scriptable hook and CTA so that my Shorts retain viewers.
- As a creator, I want claims fact-checked so that I avoid publishing misinformation.
- As a creator, I want to choose a voice and preview it so that narration fits my channel.
- As a creator, I want visuals generated per scene so that the video is engaging without filming.

#### Epic C — Review & publish

- As a creator, I want to preview and approve each video so that nothing publishes without my sign-off.
- As a creator, I want to regenerate a single asset so that I can fix one part without redoing everything.
- As a creator, I want scheduled uploads so that publishing is hands-off after approval.

#### Epic D — Operate

- As a creator, I want cross-channel analytics so that I can see what works.
- As an admin, I want provider fallback and queue visibility so that the platform stays reliable.

### 5.3 Detailed use cases

**UC-01 · Generate and approve a video**

- **Actor** — Creator (primary), AI/Render workers (secondary)
- **Precondition** — Creator is authenticated; at least one channel exists.
- **Trigger** — Creator selects "Create Video" for a channel.
- **Main flow** — 1. Creator generates topics and accepts one. 2. System generates a script; creator edits/accepts. 3. System fact-checks; creator resolves flags. 4. System synthesizes voice; creator previews/accepts. 5. System plans scenes and generates visuals; creator selects. 6. System generates captions. 7. System renders the video and generates thumbnail + SEO. 8. Video enters PENDING_REVIEW. 9. Creator previews and approves.
- **Alt / exceptions** — Any stage may be regenerated. A provider failure retries automatically; on final failure the video shows an actionable error. Rejecting at review returns the video to an editable state.
- **Postcondition** — Video is APPROVED and eligible for scheduling/upload.

**UC-02 · Connect a channel to YouTube**

- **Actor** — Creator, YouTube (external)
- **Precondition** — Verified account; channel created.
- **Main flow** — 1. Creator clicks Connect. 2. System redirects to YouTube consent (upload scope). 3. Creator grants access. 4. System exchanges the code for a refresh token and stores it encrypted. 5. Channel shows "Connected".
- **Exceptions** — Consent denied → channel stays "not linked". Token later revoked → "needs reconnect" and scheduled uploads pause.

**UC-03 · Scheduled upload**

- **Actor** — Scheduler (system), YouTube (external)
- **Precondition** — Approved video; connected channel; schedule/time set.
- **Main flow** — 1. Scheduler fires at the scheduled time. 2. Upload job is enqueued. 3. Worker uploads via YouTube API with title/description/tags/thumbnail. 4. External video id and publish time are recorded.
- **Exceptions** — Upload fails → retry with backoff; final failure surfaces an actionable error and preserves the item for manual retry.

**UC-04 · Administer providers & queues**

- **Actor** — Administrator
- **Main flow** — 1. Admin enables providers and sets priority/fallback. 2. Admin adds encrypted API keys and quotas. 3. Admin monitors queue depth and failures. 4. Admin requeues or cancels jobs as needed.
- **Postcondition** — Pipeline uses healthy providers within quota; stuck jobs are resolved.

## 6. UI / UX Specification — Wireframes

Low-fidelity wireframes define layout, components and information hierarchy for each screen; they are
not final visual design. All authenticated screens share a persistent left navigation and top bar. Colors indicate
component roles (primary action, status), not final branding.

### 6.1 Authentication

**Figure — Sign-in screen with email/password and Google sign-in, and a link to sign up.**

![Sign-in screen with email/password and Google sign-in, and a link to sign up.](assets/wf_login.png)

Split layout: brand panel and an authentication card. Includes forgot-password entry and an OAuth option
(FR-AUTH-1/2). Registration reuses the same card in a sign-up variant. OAuth tokens from Google callback
are handled via URL params and stored in Zustand.

### 6.2 Dashboard

**Figure — Dashboard: KPI summary, videos-in-progress by stage, recent activity, and a create-video action.**

![Dashboard: KPI summary, videos-in-progress by stage, recent activity, and a create-video action.](assets/wf_dashboard.png)

KPI cards map to FR-DASH-1; the progress list to FR-DASH-2; the activity feed and primary action to FR-DASH-3.

### 6.3 Channels

**Figure — Channel list with niche, schedule, YouTube link status, pending count and status.**

![Channel list with niche, schedule, YouTube link status, pending count and status.](assets/wf_channels.png)

**Figure — Channel settings: name/niche, upload schedule, YouTube connection, and content defaults.**

![Channel settings: name/niche, upload schedule, YouTube connection, and content defaults.](assets/wf_channel_settings.png)

The list supports create/edit/delete (FR-CHAN-1) and shows connection state (FR-CHAN-2). Settings capture the
schedule (FR-CHAN-3) and defaults (FR-CHAN-4).

### 6.4 Creation pipeline

**Figure — Topic Generator: niche input, generated ideas with score and tags, accept/regenerate actions.**

![Topic Generator: niche input, generated ideas with score and tags, accept/regenerate actions.](assets/wf_topics.png)

**Figure — Script Editor: editable script, live metrics, and inline fact-check summary.**

![Script Editor: editable script, live metrics, and inline fact-check summary.](assets/wf_script.png)

**Figure — Fact Checker: extracted claims with verdict, confidence and sources; flagged items are editable.**

![Fact Checker: extracted claims with verdict, confidence and sources; flagged items are editable.](assets/wf_factcheck.png)

**Figure — Voice Generator: voice selection, fine-tuning controls and a waveform preview.**

![Voice Generator: voice selection, fine-tuning controls and a waveform preview.](assets/wf_voice.png)

**Figure — Scene Planner: timed scenes with visual prompts, per-scene visual type and frame thumbnails.**

![Scene Planner: timed scenes with visual prompts, per-scene visual type and frame thumbnails.](assets/wf_scenes.png)

**Figure — Visual Generator: candidate 9:16 frames per scene with select/regenerate.**

![Visual Generator: candidate 9:16 frames per scene with select/regenerate.](assets/wf_visuals.png)

**Figure — Caption Generator: caption style controls, timed transcript with keyword emphasis, and a phone preview.**

![Caption Generator: caption style controls, timed transcript with keyword emphasis, and a phone preview.](assets/wf_captions.png)

**Figure — Video Renderer: overall progress and per-step status (normalize, timeline, captions, mix, encode, QC).**

![Video Renderer: overall progress and per-step status (normalize, timeline, captions, mix, encode, QC).](assets/wf_render.png)

**Figure — Thumbnail Generator: headline overlay, concept options and CTR/safe-zone guidance.**

![Thumbnail Generator: headline overlay, concept options and CTR/safe-zone guidance.](assets/wf_thumbnail.png)

**Figure — SEO Generator: title, description, hashtags and keyword/tag fields with length awareness.**

![SEO Generator: title, description, hashtags and keyword/tag fields with length awareness.](assets/wf_seo.png)

These screens realize FR-TOP, FR-SCR, FR-FACT, FR-VOX, FR-SCN, FR-VIS, FR-CAP, FR-REN, FR-THU and FR-SEO. Each
stage supports regeneration and stores its output as an asset referenced by the video.

### 6.5 Review & approval

**Figure — Review screen: video preview alongside editable title/script, per-asset regeneration, pre-publish checks, and approve/reject.**

![Review screen: video preview alongside editable title/script, per-asset regeneration, pre-publish checks, and approve/reject.](assets/wf_review.png)

This is the mandatory gate (FR-REV). Approve is the only path to an upload job; per-asset regeneration
(FR-REV-2) avoids restarting the pipeline.

### 6.6 Scheduling & analytics

**Figure — Scheduler: weekly calendar of uploads across channels and platforms with per-item status.**

![Scheduler: weekly calendar of uploads across channels and platforms with per-item status.](assets/wf_scheduler.png)

**Figure — Analytics: KPI cards, views-over-time, top videos and per-channel engagement.**

![Analytics: KPI cards, views-over-time, top videos and per-channel engagement.](assets/wf_analytics.png)

### 6.7 Administration

**Figure — Admin console: provider status and priority, queue health, and API-key usage against quota.**

![Admin console: provider status and priority, queue health, and API-key usage against quota.](assets/wf_admin.png)

## 7. Data Design

### 7.1 Entity-relationship overview

MongoDB is the system of record, accessed via **Mongoose 9** schemas. Binary content (rendered videos,
thumbnails, audio) is stored locally in `storage/assets/` during development and would use object storage
in production. The core entities and their relationships are shown below.

**Figure — Entity-relationship diagram. Referenced by Mongoose `ref` fields.**

```mermaid
erDiagram
  users ||--o{ channels : owns
  users ||--o{ oauth_credentials : has
  channels ||--o{ topics : has
  topics ||--o{ scripts : has
  scripts ||--o{ fact_checks : has
  scripts ||--o{ voices : has
  scripts ||--o{ scenes : has
  channels ||--o{ assets : owns
  assets ||--o{ voices : "audio for"
  assets ||--o{ scenes : "visual for"
  channels ||--o{ videos : has
  scripts ||--o{ videos : "source of"
  assets ||--o{ videos : "final/thumb"
  videos ||--|| seo_metadata : has
  videos ||--o{ uploads : "published via"
  uploads ||--o{ analytics : "measured by"
  jobs ||--o{ videos : "renders"
  ai_providers ||--o{ api_keys : has

  users { ObjectId _id; string email; string passwordHash; string googleId; string displayName; enum role; enum status }
  channels { ObjectId _id; ObjectId userId; string name; string niche; string youtubeChannelId; object uploadSchedule; enum status }
  oauth_credentials { ObjectId _id; ObjectId userId; enum provider; string accessTokenEnc; string refreshTokenEnc; string scope; date expiresAt }
  topics { ObjectId _id; ObjectId channelId; string title; array keywords; number score; enum status }
  scripts { ObjectId _id; ObjectId topicId; ObjectId videoId; string style; string body; int estDurationSec; int version; enum status }
  fact_checks { ObjectId _id; ObjectId scriptId; string claim; enum verdict; number confidence; array sources }
  voices { ObjectId _id; ObjectId scriptId; ObjectId videoId; string provider; string voiceName; number speed; string emotion; ObjectId audioAssetId; number durationSec; enum status }
  scenes { ObjectId _id; ObjectId scriptId; ObjectId videoId; int sequenceNo; string textSegment; int startMs; int endMs; string visualPrompt; enum visualType; ObjectId assetId; enum status }
  assets { ObjectId _id; ObjectId channelId; enum type; string provider; string storageKey; string mime; int width; int height; int durationMs; int sizeBytes; object meta }
  videos { ObjectId _id; ObjectId channelId; ObjectId topicId; ObjectId scriptId; ObjectId voiceId; string title; ObjectId finalAssetId; ObjectId thumbnailAssetId; ObjectId renderJobId; enum status; ObjectId approvedBy; date approvedAt }
  seo_metadata { ObjectId _id; ObjectId videoId; string title; string description; array hashtags; array tags }
  uploads { ObjectId _id; ObjectId videoId; ObjectId channelId; string platform; string externalVideoId; date scheduledAt; date publishedAt; string visibility; enum status }
  analytics { ObjectId _id; ObjectId uploadId; ObjectId videoId; date date; int views; int watchTimeSec; int likes; int comments; int shares; int subscribersGained; int revenueMicros }
  jobs { ObjectId _id; string type; enum status; int priority; object payload; int attempts; int maxAttempts; string lastError; date scheduledAt; string workerId; ObjectId relatedVideoId }
  ai_providers { ObjectId _id; enum kind; string name; string baseUrl; object config; boolean enabled; int priority }
  api_keys { ObjectId _id; ObjectId providerId; string label; string keyEnc; enum status; object quota }
```

### 7.2 Collection specifications

Every Mongoose document has `_id` (ObjectId), `createdAt` and `updatedAt` (timestamps). The `toJSON`
transform converts `_id` to `id` and strips `__v`. Monetary values are stored as integer micros.
References use Mongoose `ref` fields.

**users**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK | Account identifier. |
| email | String | unique, required | Login key. |
| passwordHash | String | sparse | bcryptjs; null for OAuth-only users. |
| googleId | String | unique, sparse | Linked Google identity. |
| displayName | String | required |  |
| role | Enum('creator','admin') | default 'creator' |  |
| emailVerified | Boolean | default false | Gate for linking/publish. |
| status | Enum('active','locked','disabled') | default 'active' |  |
| lastLoginAt | Date | nullable |  |

*Indexes: unique(email), unique(googleId).*

**channels**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK |  |
| userId | ObjectId | ref User, required | Owner. |
| name | String | required |  |
| niche | String | required | Drives topic generation. |
| description | String | optional |  |
| youtubeChannelId | String | nullable | External channel id. |
| oauthCredentialId | ObjectId | ref OAuthCredential, nullable | YouTube link. |
| uploadSchedule | Object | nullable | { frequency, time(s) }. |
| defaults | Object | nullable | voice/style/visual defaults. |
| status | Enum('draft','active','warning','disabled') | default 'draft' |  |

*Indexes: (userId), (status).*

**oauth_credentials**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK |  |
| userId | ObjectId | ref User, required |  |
| provider | Enum('google','youtube') | required |  |
| accessTokenEnc | String | required | Encrypted at rest. |
| refreshTokenEnc | String | nullable | Encrypted at rest. |
| scope | String | required | Granted scopes. |
| expiresAt | Date | nullable | Access-token expiry. |

**topics**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK |  |
| channelId | ObjectId | ref Channel, required |  |
| title | String | required | Idea/angle. |
| keywords | [String] | optional |  |
| score | Number | optional | Relevance 0–100. |
| status | Enum('suggested','accepted','rejected') | default 'suggested' |  |

**scripts**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK |  |
| videoId | ObjectId | ref Video, required |  |
| topicId | ObjectId | ref Topic, required |  |
| style | String | required | e.g. punchy/educational. |
| body | String | required | Full script text. |
| estDurationSec | Number | optional | Estimated runtime. |
| version | Number | default 1 | Incremented on edit. |
| status | Enum('draft','accepted') | default 'draft' |  |

**fact_checks**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK |  |
| scriptId | ObjectId | ref Script, required |  |
| claim | String | required | Extracted claim. |
| verdict | Enum('verified','review','unsupported') | required |  |
| confidence | Number | optional | 0–1. |
| sources | [Object] | optional | Reference links. |

**voices, scenes, assets**

| Collection | Key fields | Purpose |
| --- | --- | --- |
| voices | _id, scriptId ref, videoId ref, provider, voiceName, speed, emotion, audioAssetId ref→assets, durationSec, status | Synthesized narration and its parameters. |
| scenes | _id, scriptId ref, videoId ref, sequenceNo, textSegment, startMs, endMs, visualPrompt, visualType (ai_image/ai_video/stock), assetId ref→assets, status | Timed scene breakdown and chosen visual. |
| assets | _id, channelId ref, type, provider, storageKey, mime, width, height, durationMs, sizeBytes, meta (Mixed) | All binary artifacts (local storage or object storage). |

**videos**

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| _id | ObjectId | PK |  |
| channelId | ObjectId | ref Channel, required |  |
| topicId | ObjectId | ref Topic | Provenance. |
| scriptId | ObjectId | ref Script | Provenance. |
| voiceId | ObjectId | ref Voice, nullable |  |
| title | String | nullable | Working title. |
| finalAssetId | ObjectId | ref Asset, nullable | Rendered MP4. |
| thumbnailAssetId | ObjectId | ref Asset, nullable |  |
| renderJobId | ObjectId | ref Job, nullable |  |
| status | Enum | required | See 7.3. |
| approvedBy | ObjectId | nullable | Review gate audit. |
| approvedAt | Date | nullable |  |

*Indexes: (channelId, status), (status).*

**seo_metadata, uploads, analytics, jobs**

| Collection | Key fields | Purpose |
| --- | --- | --- |
| seo_metadata | _id, videoId ref, title, description, hashtags[], tags[] | Publish metadata per video. |
| uploads | _id, videoId ref, channelId ref, platform, externalVideoId, scheduledAt, publishedAt, visibility, status | One row per publish attempt/target. |
| analytics | _id, uploadId ref, videoId ref, date, views, watchTimeSec, likes, comments, shares, subscribersGained, revenueMicros | Daily metric snapshots. |
| jobs | _id, type, status, priority, payload (Mixed), attempts, maxAttempts, lastError, scheduledAt, workerId, relatedVideoId ref | Async work units (Section 11). |

**ai_providers, api_keys, audit_logs**

| Collection | Key fields | Purpose |
| --- | --- | --- |
| ai_providers | _id, kind (llm/tts/image/video), name, baseUrl, config (Mixed), enabled, priority | Configurable providers with fallback order. |
| api_keys | _id, providerId ref, label, keyEnc, status (active/revoked), quota (Mixed) | Encrypted keys and quotas. |
| audit_logs | _id, userId, action, entity, entityId, meta (Mixed), ip | Security/content-relevant events. |

### 7.3 Enumerations

- **video_status** — DRAFT → GENERATING → RENDERING → PENDING_REVIEW → APPROVED → SCHEDULED → PUBLISHED; plus REJECTED, FAILED.
- **job.status** — QUEUED, RUNNING, SUCCEEDED, FAILED, RETRYING, DEAD_LETTER, CANCELLED (Section 11).
- **upload.status** — SCHEDULED, UPLOADING, PUBLISHED, FAILED, CANCELLED.
- **asset.type** — image, video, audio, music, thumbnail, subtitle, final.
- **provider.kind** — llm, tts, image, video.
- **topic.status** — suggested, accepted, rejected.
- **script.status** — draft, accepted.
- **voice.status** — pending, generating, completed, failed.
- **scene.status** — pending, generating, completed, failed.
- **channel.status** — draft, active, warning, disabled.
- **user.role** — creator, admin.
- **user.status** — active, locked, disabled.

### 7.4 Data retention & lifecycle

- Intermediate assets (candidate visuals, superseded audio) MAY be pruned after a configurable window once a video is published.
- Final videos and thumbnails are retained while the channel is active; soft-deleted channels retain analytics for the retention window (FR-CHAN-5).
- Encrypted OAuth credentials are deleted on channel disconnect or account deletion.
- Audit logs are retained per policy (e.g. 12 months) independent of content deletion.

## 8. API Specification

### 8.1 Conventions

- **Base & versioning:** all endpoints under `/api/v1`. Breaking changes increment the version.
- **Auth:** `Authorization: Bearer <JWT>` (access token). Public: register, login, refresh, OAuth callbacks.
- **Content type:** `application/json`; binaries transfer via local file paths or pre-signed URLs, not through the API.
- **Errors:** consistent `{ error: { code, message, details?, request_id?, retryable? } }` envelope (Section 13.2).
- **Rate limits:** per-user token bucket; `429` with `Retry-After` when exceeded.

### 8.2 Endpoint reference

#### Authentication

**`POST /api/v1/auth/register`** — Create an account. Body: `{email, password, displayName}`. Returns 201 with user summary.

**`POST /api/v1/auth/login`** — Body: `{email, password}`. Returns `{accessToken, refreshToken, expiresIn}`.

```
200 OK
{ "accessToken": "eyJ…", "refreshToken": "eyJ…", "expiresIn": 1800 }
```

**`POST /api/v1/auth/refresh`** — Body: `{refreshToken}`. Returns a new access token.

**`POST /api/v1/auth/logout`** — Revokes the presented refresh token.

**`GET /api/v1/auth/me`** — Returns the current user from a valid access token. Used by the client on page load.

**`GET /api/v1/auth/google/callback`** — OAuth callback; exchanges code, upserts user, redirects to `/login` with tokens as URL params.

#### Channels

**`GET /api/v1/channels`** — List the caller's channels with status and pending counts.

**`POST /api/v1/channels`** — Create a channel. Body: `{name, niche, description?}`.

**`GET /api/v1/channels/[id]`** — Get a single channel with details.

**`PUT /api/v1/channels/[id]`** — Update name, niche, schedule, or defaults.

**`DELETE /api/v1/channels/[id]`** — Soft-delete the channel (FR-CHAN-5).

**`POST /api/v1/channels/[id]/connect-youtube`** — Returns a YouTube consent URL; completion stores encrypted credentials.

**`GET /api/v1/channels/[id]/topics`** — List topics for a channel.

**`POST /api/v1/channels/[id]/topics`** — Generate topic ideas. Body: `{count?}`. Returns a list with scores.

#### Content pipeline

**`POST /api/v1/topics/[id]/accept`** — Accept a topic; creates a DRAFT video and returns it.

**`GET /api/v1/videos/[id]`** — Full video with assets, script, SEO and status for the review screen.

**`PUT /api/v1/videos/[id]`** — Update video fields (title, etc.).

**`POST /api/v1/videos/[id]/script`** — Generate a script. Body: `{style, targetSeconds?}`.

**`POST /api/v1/videos/[id]/factcheck`** — Run/refresh the fact check for the current script.

**`POST /api/v1/videos/[id]/voice`** — Generate TTS. Body: `{voiceName?, speed?, emotion?}`.

**`POST /api/v1/videos/[id]/scenes`** — Plan scenes from the narration; returns timed scenes.

**`POST /api/v1/videos/[id]/captions`** — Generate timed captions. Body: `{style?}`.

**`POST /api/v1/videos/[id]/render`** — Enqueue the render job. Returns `{jobId}`.

**`POST /api/v1/videos/[id]/seo`** — Generate title/description/hashtags.

#### Review, scheduling & analytics

**`POST /api/v1/videos/[id]/approve`** — Approve the video (review gate). Transitions to APPROVED; required before scheduling.

**`POST /api/v1/videos/[id]/reject`** — Reject; returns the video to an editable state.

**`GET /api/v1/videos/[id]/uploads`** — List uploads for a video.

**`POST /api/v1/videos/[id]/uploads`** — Schedule/publish an approved video. Body: `{platform, scheduledAt?, visibility}`.

**`GET /api/v1/analytics?channelId=&from=&to=`** — Aggregated metrics and top videos for a range.

**`GET /api/v1/dashboard`** — Dashboard KPIs: channel count, pending reviews, scheduled, published.

#### Jobs & admin

**`GET /api/v1/jobs/[id]`** — Job status/progress for polling clients.

**`GET /api/v1/admin/providers`** — List AI providers with status.

**`POST /api/v1/admin/providers`** — Create or update a provider.

**`GET /api/v1/admin/keys`** — List API keys.

**`POST /api/v1/admin/keys`** — Create or update an API key.

**`GET /api/v1/admin/queues`** — Queue depths and failure counts (admin).

### 8.3 Provider abstraction

AI providers are resolved at runtime by the **provider registry** (`src/lib/providers/registry.ts`). Each
provider category (LLM, TTS, Image) has a typed interface (`LLMProvider`, `TTSProvider`, `ImageProvider`)
defined in `src/lib/providers/base.ts`. Implementations:

| Provider | Category | Adapter | Env Var |
| --- | --- | --- | --- |
| OpenAI | LLM | `src/lib/providers/llm/openai.ts` | `OPENAI_API_KEY` |
| OpenAI DALL-E 3 | Image | `src/lib/providers/image/dalle.ts` | `OPENAI_API_KEY` |
| ElevenLabs | TTS | `src/lib/providers/tts/elevenlabs.ts` | `ELEVENLABS_API_KEY` |
| Google Gemini | LLM | *(reserved)* | `GEMINI_API_KEY` |
| Stability AI | Image | *(reserved)* | `STABILITY_API_KEY` |

The registry returns the first available provider per category based on env var presence. Fallback to the next
provider occurs on retryable failure (timeout, 5xx, rate limit).

## 9. AI Workflow & Prompt Engineering

### 9.1 Provider abstraction

Every AI capability is reached through a typed adapter interface (`LLMProvider`,
`TTSProvider`, `ImageProvider`). Adapters normalize request and
response shapes, enforce timeouts, translate provider errors into the internal taxonomy (Section 13), and emit
usage/cost metrics. A registry resolves the active provider per capability using environment variable presence
with automatic fallback to the next enabled provider on a retryable failure.

> **Why abstraction matters:** Providers change pricing, limits and quality frequently. Isolating them
> behind adapters lets operations swap or fail over providers via configuration (FR-ADM-1) with no code change in the
> pipeline.

### 9.2 Content generation pipeline

The AI stages run in sequence per video; each stage's output is validated and persisted before the next is
enqueued. Text stages call the LLM adapter; voice calls TTS; visuals call image adapters.

**Figure — AI content-generation stages. Solid arrows are the stage sequence; dashed arrows are provider calls.**

```mermaid
flowchart LR
  t["Topic Research"] --> s["Script Generation"] --> f["Fact Check"] --> v["Voice Synthesis"]
  v --> sc["Scene Planning"] --> vis["Visual Generation"] --> cap["Caption Generation"] --> seo["SEO Generation"]
  t -.-> LLM(["LLM"])
  s -.-> LLM
  f -.-> LLM
  sc -.-> LLM
  seo -.-> LLM
  v -.-> TTS(["TTS"])
  vis -.-> IMG(["Image API"])
```

### 9.3 Prompt strategy per stage

Prompts follow a consistent contract: a **role/system** message establishing tone and constraints; a
**task** with explicit inputs; a required **output format** (JSON schema where structured); and explicit
**exit conditions** (length, language, safety). Structured stages request JSON only and are parsed strictly;
malformed output triggers a bounded repair-retry.

| Stage | Goal | Key inputs | Output (validated) |
| --- | --- | --- | --- |
| Topic | Rank fresh, on-niche ideas | niche, recent titles, count | JSON list of {title, keywords, score} |
| Script | Hook-led 30–60s script | topic, style, target seconds | {hook, body, cta, estDuration} |
| Fact check | Claim extraction + verdicts | script body | JSON list of {claim, verdict, confidence, sources} |
| Scene plan | Timed visual segmentation | narration timings, script | JSON list of {seq, startMs, endMs, prompt, type} |
| Visual prompt | Vivid 9:16 image prompt | scene text, channel style | prompt string within safety rules |
| SEO | Platform-fit metadata | topic, script, platform limits | {title, description, hashtags[]} |

### 9.4 Prompt templates (illustrative)

```
SYSTEM: You are a scriptwriter for faceless {niche} Shorts. Voice: {style}.
Write for spoken narration, 30–60 seconds. Start with a 1-line hook that
creates curiosity; end with a clear CTA. No on-screen presenter references.

TASK: Topic: "{topicTitle}". Keywords: {keywords}.
Return JSON only:
{ "hook": string, "body": string, "cta": string, "estDurationSec": number }

CONSTRAINTS: <= 130 words. Plain language (grade <= 7). No unverifiable
superlatives. Language: {language}.
```

```
SYSTEM: You are a meticulous fact-checker. Extract atomic factual claims from
the script. For each, judge verified | review | unsupported with confidence 0–1
and cite sources when confident.
Return JSON only: [ { "claim","verdict","confidence","sources":[…] } ]
```

### 9.5 Guardrails, validation & cost control

- **Schema validation:** structured outputs are parsed against a schema; failures trigger one bounded repair-retry, then the stage fails cleanly.
- **Safety:** prompts forbid disallowed content; a moderation check runs on scripts and image prompts before generation.
- **Determinism where useful:** low temperature for fact-check and SEO; higher for ideation.
- **Cost control:** per-request token/character caps; per-user and per-provider quotas (FR-ADM-2); usage metered to `api_keys.quota`.
- **Traceability:** each stage records provider, model, tokens and latency for audit and cost reporting.

## 10. Video Generation Pipeline

### 10.1 Render stages

Once scene visuals, narration and captions are approved, the render process composes the final MP4 through a
deterministic sequence of FFmpeg operations. Each stage is idempotent and writes intermediate outputs to a
scratch area (`storage/temp/`); only the final artifact is promoted to `storage/assets/`.

**Figure — Render pipeline. A failed QC check returns the job for a bounded retry.**

```mermaid
flowchart LR
  in["Approved Assets"] --> norm["Normalize (audio -14 LUFS, img 1080x1920)"]
  norm --> tl["Build Timeline (scene timings)"] --> ov["Overlay Captions (burn-in)"]
  ov --> mix["Mix Audio (VO + music duck)"] --> enc["Encode H.264 (FFmpeg)"]
  enc --> qc["QC Check (duration, loudness)"] --> out[("final.mp4 -> storage")]
  qc -. "fail -> retry" .-> norm
```

### 10.2 Asset flow & storage

- Inputs (scene images/clips, narration audio, optional music, caption timings) are fetched from local storage by key.
- Intermediate files live in ephemeral `storage/temp/` and are deleted on completion.
- The final `final.mp4` and any generated thumbnail are uploaded to `storage/assets/`; their keys are recorded on the `videos` and `assets` documents.

### 10.3 FFmpeg composition

Rendering builds a filtergraph that scales/pads each visual to 1080×1920, concatenates scenes on the audio
timeline, overlays burned-in captions, and mixes narration with ducked background music. Illustrative encode:

```
ffmpeg -y \
  -i scene_concat.mp4 -i narration.wav -i music.mp3 \
  -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,\
crop=1080:1920,subtitles=captions.ass[v]; \
[2:a]volume=0.15[m];[1:a][m]amix=inputs=2:duration=first[a]" \
  -map "[v]" -map "[a]" -r 30 -c:v libx264 -preset medium -crf 20 \
  -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart final.mp4
```

### 10.4 Output specifications

| Target | Resolution | Container / codecs | Constraints |
| --- | --- | --- | --- |
| YouTube Shorts | 1080×1920 (9:16) | MP4 / H.264 + AAC | ≤ 60s; ~−14 LUFS; faststart. |
| Instagram Reels (export) | 1080×1920 | MP4 / H.264 + AAC | ≤ 90s; downloadable export. |
| TikTok (export) | 1080×1920 | MP4 / H.264 + AAC | Downloadable export. |
| Thumbnail | 1280×720 | JPG/PNG | < 2 MB. |

## 11. Queue & Job Processing

### 11.1 Job model & states

All long-running work is a persisted `jobs` document in MongoDB. Each job carries a type, a
JSON payload, attempt counters and timing. Jobs move through a well-defined state machine; terminal states are
SUCCEEDED, DEAD_LETTER and CANCELLED. There is no external Redis queue — jobs are processed by API route
handlers that query for QUEUED jobs and transition them to RUNNING.

**Figure — Job state machine. Retries occur while attempts remain; exhausted jobs move to the dead-letter state.**

```mermaid
stateDiagram-v2
  [*] --> QUEUED
  QUEUED --> RUNNING : claimed by handler
  QUEUED --> CANCELLED : user cancel
  RUNNING --> SUCCEEDED : done
  RUNNING --> FAILED : error
  RUNNING --> CANCELLED : user cancel
  FAILED --> RETRYING : attempts < max
  RETRYING --> RUNNING : backoff elapsed
  FAILED --> DEAD_LETTER : attempts = max
  SUCCEEDED --> [*]
  DEAD_LETTER --> [*]
  CANCELLED --> [*]
```

### 11.2 Orchestration

The orchestrator advances a video through the pipeline by creating the next stage's job when the current stage
succeeds, persisting stage output first. This keeps each stage simple and stateless and makes the pipeline
resumable after a crash — the video's status and completed assets determine the next job.

**Figure — Per-video orchestration. Each stage is an independent job; the video reaches PENDING_REVIEW before any upload job can exist.**

```mermaid
flowchart TB
  start(["Video created (status=DRAFT)"]) --> t["topic.generate"]
  t --> sc["script.generate"] --> fc["fact.check"] --> vo["voice.synthesize"]
  vo --> ps["scene.plan"] --> vg["visual.generate"] --> cg["caption.generate"]
  cg --> rn["video.render"] --> th["thumbnail.generate"] --> se["seo.generate"]
  se --> rev(["status = PENDING_REVIEW"])
  rev -->|creator approves| up["Upload job"]
```

### 11.3 Job processing (MVP)

In the MVP, pipeline stages are executed **synchronously** within API route handlers. When a user triggers a
stage (e.g. `POST /api/v1/videos/[id]/script`), the handler:

1. Creates a `Job` document with status `RUNNING`.
2. Calls the appropriate AI provider adapter.
3. Persists the output (Script, Voice, Scene, etc.) and updates the Video status.
4. Transitions the Job to `SUCCEEDED` (or `FAILED` on error).

This eliminates the need for a separate worker process, Redis queue, or container orchestration. For longer-running
stages (render, upload), the job model supports future migration to a background worker without API changes.

### 11.4 Retry, backoff & idempotency

- **Retries:** retryable failures (timeouts, 5xx, rate limits) retry up to `maxAttempts` with exponential backoff and jitter; non-retryable failures (validation, auth) fail immediately.
- **Dead-letter:** jobs exhausting retries move to DEAD_LETTER for admin inspection and manual requeue (FR-ADM-3).
- **Idempotency:** job handlers are idempotent keyed by `(videoId, stage)`; re-running a completed stage returns the existing asset instead of regenerating.

## 12. Authentication & Authorization Flow

### 12.1 Email / password sign-in

**Figure — Email/password sign-in sequence. Calls are solid; returns are dashed.**

```mermaid
sequenceDiagram
  participant Browser
  participant API
  participant DB
  Browser->>API: POST /auth/login {email,pwd}
  API->>DB: findOne user by email
  DB-->>API: user + passwordHash
  API->>API: bcrypt.compare()
  API-->>Browser: 200 {accessToken, refreshToken}
```

### 12.2 Google sign-in (OAuth 2.0)

**Figure — Google OAuth sign-in. The user is upserted by verified email/Google id.**

```mermaid
sequenceDiagram
  participant Browser
  participant API
  participant Google
  participant DB
  Browser->>Google: redirect to consent
  Google-->>Browser: auth code
  Browser->>API: GET /auth/google/callback?code
  API->>Google: exchange code -> tokens
  Google-->>API: id_token + profile
  API->>DB: upsert user (googleId)
  API-->>Browser: redirect to /login?accessToken=...&refreshToken=...
```

### 12.3 YouTube channel authorization

Connecting a channel is a separate authorization with upload scope; the resulting refresh token is stored
encrypted and used by the upload process on the creator's behalf.

**Figure — YouTube authorization for upload scope; encrypted credentials are persisted per channel.**

```mermaid
sequenceDiagram
  participant Browser
  participant API
  participant YouTube
  participant DB
  Browser->>API: POST /channels/{id}/connect-youtube
  API-->>Browser: YouTube consent URL
  Browser->>YouTube: grant upload scope
  YouTube-->>API: callback + auth code
  API->>YouTube: exchange -> refreshToken
  YouTube-->>API: tokens
  API->>DB: store oauthCredential (encrypted)
```

### 12.4 Token & session management

- Access tokens are short-lived JWTs (≤ 30 min); refresh tokens are longer-lived, rotated on use, and revocable.
- Third-party (Google/YouTube) tokens are encrypted at rest; access tokens are refreshed transparently before expiry.
- Logout revokes the refresh token; a revoked token cannot mint new access tokens.
- The client stores tokens in Zustand (persisted to `localStorage`) and attaches them via Axios request interceptor.
- On 401 responses, the Axios response interceptor attempts a token refresh before retrying the original request.

### 12.5 Role-based access control

| Role | Capabilities |
| --- | --- |
| creator | Full CRUD over own channels, videos, schedules and analytics. Cannot access other users' data or admin functions. |
| admin | All creator capabilities plus provider/key management, queue operations, and audit-log access. |

Authorization is enforced server-side on every request: ownership checks scope creators to their own resources;
admin-only endpoints require the admin role. The client UI hides unavailable actions but is never the enforcement
point.

## 13. Error Handling & Resilience

### 13.1 Error taxonomy

| Class | Examples | Handling |
| --- | --- | --- |
| Validation | Bad input, schema failure | 400; no retry; surfaced to user. |
| Auth | Expired/invalid token, denied scope | 401/403; re-auth or reconnect. |
| Not found | Missing resource | 404. |
| Rate limit | Provider or platform throttling | 429; retry with backoff + Retry-After. |
| Provider | 5xx, timeout, malformed AI output | Retry, then fail over to next provider; else fail stage. |
| Rendering | FFmpeg failure, QC out of bounds | Bounded retry; then FAILED with diagnostics. |
| Internal | Unexpected exception | 500; alert; job to DEAD_LETTER. |

### 13.2 Error response format

```
HTTP 4xx/5xx
{
  "error": {
    "code": "PROVIDER_TIMEOUT",
    "message": "Voice provider timed out.",
    "details": { "stage": "voice", "provider": "tts-a" },
    "request_id": "req_01H…",
    "retryable": true
  }
}
```

### 13.3 Per-module failure modes

| Module | Failure mode | Recovery |
| --- | --- | --- |
| Script / Topic / SEO | Malformed JSON from LLM | One repair-retry, then provider fallback, then fail stage. |
| Voice | TTS timeout / quota | Retry with backoff; fail over provider; surface if exhausted. |
| Visuals | Generation rejected / low quality | Regenerate with adjusted prompt; creator can retry manually. |
| Render | FFmpeg error / QC fail | Bounded retry; preserve logs; mark FAILED with reason. |
| Upload | YouTube error / token revoked | Retry; set channel "needs reconnect"; keep item for manual retry. |
| Analytics sync | API error | Skip cycle; retry next schedule; no data loss (idempotent upsert). |

### 13.4 Logging, monitoring & alerting

- **Structured logs** with `request_id`/`job_id` correlation across API and pipeline stages.
- **Metrics:** job success/failure rates, stage latency, provider cost, render time, upload success.
- **Alerts:** provider error spikes, render p90 breach, quota exhaustion.

## 14. Non-Functional Requirements

### 14.1 Performance

- **NFR-PERF-1** `MUST` — Interactive API endpoints (non-generative) shall respond within 300 ms at p95 under nominal load.

- **NFR-PERF-2** `MUST` — Render of a 60-second Short shall complete within 5 minutes at p90.

- **NFR-PERF-3** `SHOULD` — The automated pipeline (excl. human review) shall complete within 8 minutes at p90.

### 14.2 Scalability

- **NFR-SCALE-1** `MUST` — API routes shall be stateless and support horizontal scaling via serverless functions (Vercel).

- **NFR-SCALE-2** `SHOULD` — The system shall support ≥ 10 concurrent video generations without violating performance targets, given adequate AI provider quota.

### 14.3 Reliability & availability

- **NFR-REL-1** `MUST` — Core services shall target ≥ 99.5% monthly availability (Vercel + MongoDB Atlas SLAs).

- **NFR-REL-2** `MUST` — No pipeline stage shall lose committed work on crash; jobs are durable in MongoDB and resumable.

- **NFR-REL-3** `SHOULD` — ≥ 99% of jobs shall reach a terminal state without manual intervention.

### 14.4 Security

- **NFR-SEC-1** `MUST` — All traffic shall use TLS 1.2+. Secrets and third-party tokens shall be encrypted at rest.

- **NFR-SEC-2** `MUST` — Passwords shall be stored with bcryptjs; authorization shall be enforced server-side on every request.

- **NFR-SEC-3** `SHOULD` — The system shall follow OWASP Top-10 mitigations and log security-relevant events for audit.

### 14.5 Usability & accessibility

- **NFR-USE-1** `SHOULD` — The web app shall meet WCAG 2.1 AA and be responsive down to common mobile widths.

- **NFR-USE-2** `SHOULD` — Long operations shall show progress and never block the UI.

### 14.6 Maintainability & observability

- **NFR-MNT-1** `MUST` — Provider integrations shall be swappable via environment variables without code change.

- **NFR-MNT-2** `SHOULD` — Structured logs shall allow a failure to be localized to a stage and provider.

### 14.7 Compliance & cost

- **NFR-CMP-1** `MUST` — Publishing shall require explicit human approval; the review action shall be auditable.

- **NFR-CMP-2** `SHOULD` — Per-user and per-provider quotas shall bound AI spend; usage shall be reportable.

## 15. Deployment Architecture

### 15.1 Topology

The application is a single **Next.js 16** project deployed to **Vercel**. The serverless platform handles
TLS termination, CDN for static assets, and auto-scaling of API route handlers. MongoDB Atlas provides the
managed database cluster. No Redis, no S3, no container orchestration.

**Figure — Deployment topology: single Next.js project + MongoDB Atlas.**

```mermaid
flowchart TB
  user(["Creator / Admin Browser"])
  subgraph Vercel["Vercel Platform"]
    edge["Edge Network / CDN"]
    fn["Serverless Functions\n(API Route Handlers)"]
    static["Static Assets\n(React bundles, CSS, JS)"]
  end
  subgraph Atlas["MongoDB Atlas"]
    mongo[("MongoDB Cluster\nshortsforge database")]
  end
  ext["External APIs\n(OpenAI · ElevenLabs · YouTube)"]
  user --> edge
  edge --> static
  edge --> fn
  fn --> mongo
  fn -.-> ext
```

### 15.2 Environments

| Environment | Purpose | Notes |
| --- | --- | --- |
| Development | Local | `npm run dev`; MongoDB Atlas (shared cluster) or local MongoDB; low/no AI quotas. |
| Production | Live | Vercel deployment; MongoDB Atlas (dedicated cluster); full AI provider quotas. |

### 15.3 CI/CD

- On push: lint (`eslint`), type-check (`tsc --noEmit`), build (`next build`).
- On merge to main: Vercel auto-deploys; smoke tests via health check endpoint.
- Database schema changes are handled by Mongoose schema evolution (no migration tool needed).

### 15.4 Scaling & observability

- Vercel serverless functions auto-scale by request volume; no manual configuration needed.
- MongoDB Atlas provides auto-scaling storage and read replicas.
- Application logs are available via Vercel function logs and MongoDB Atlas monitoring.
- Future: OpenTelemetry integration for distributed tracing across API → provider calls.

## 16. Roadmap — MVP vs Future

### 16.1 MVP scope

The MVP delivers a single-creator, YouTube-first end-to-end flow with the mandatory review gate.

- Auth (email/password + Google), channel management, YouTube connect.
- Full generation pipeline: topic → script → fact check → voice → scenes → visuals → captions → render → thumbnail → SEO.
- Review & approve; scheduled upload to YouTube Shorts; exports for Reels/TikTok.
- Basic cross-channel analytics; admin console for providers, keys and queue health.

### 16.2 Phase 2

- Direct publishing to additional platforms where APIs permit.
- Custom/user-defined prompt templates per channel; A/B testing of titles/thumbnails.
- Batch generation across a channel; richer trend signals in topic generation.
- Team accounts and collaboration (multiple reviewers, shared channels).
- Background job processing (Redis + worker process) for long-running render/upload stages.

### 16.3 Future enhancements

- Multi-language generation and localization/dubbing.
- Trend prediction and competitor analysis.
- Revenue forecasting from analytics.
- Optional autonomous mode with configurable guardrails (still opt-in per channel).
- Migration to dedicated compute for rendering (GPU-accelerated FFmpeg).

### 16.4 Prioritization matrix

| Capability | Value | Effort | Phase |
| --- | --- | --- | --- |
| End-to-end pipeline + review gate | High | High | MVP |
| YouTube scheduled upload | High | Medium | MVP |
| Cross-channel analytics | Medium | Medium | MVP |
| Custom prompt templates | Medium | Low | Phase 2 |
| A/B testing | Medium | Medium | Phase 2 |
| Background job workers | Medium | Medium | Phase 2 |
| Multi-language | High | High | Future |
| Competitor analysis / forecasting | Medium | High | Future |

## 17. Appendices

### 17.1 Requirements traceability (representative)

| Requirement | Module / screen | API | Use case |
| --- | --- | --- | --- |
| FR-AUTH-1/2/3 | 4.1 · login | /auth/* | UC-01, UC-02 |
| FR-CHAN-2 | 4.3 · channel settings | /channels/[id]/connect-youtube | UC-02 |
| FR-SCR-1/2 | 4.5 · script | /videos/[id]/script | UC-01 |
| FR-REN-1/2 | 4.11 · render | /videos/[id]/render | UC-01 |
| FR-REV-3 | 4.14 · review | /videos/[id]/approve | UC-01 |
| FR-UP-1 | 4.15 · scheduler | /videos/[id]/uploads | UC-03 |
| FR-ADM-1/3 | 4.17 · admin | /admin/* | UC-04 |

### 17.2 Glossary

See Section 1.4 for the primary definitions. Additional terms: **Filtergraph** — FFmpeg's
chained audio/video filter description; **Idempotent** — an operation that can be repeated without changing
the result beyond the first application; **Mongoose ODM** — MongoDB Object-Document Mapper for Node.js;
**Serverless** — execution model where the platform scales function instances automatically per request.

### 17.3 Open questions

| # | Question | Owner |
| --- | --- | --- |
| 1 | Which specific LLM/TTS/image providers are the launch defaults, and their quotas? | Product / Ops |
| 2 | Is background music licensed centrally, or supplied per creator? | Legal / Product |
| 3 | Confirm Instagram/TikTok API availability for direct publishing vs export-only. | Eng |
| 4 | Data-retention windows for intermediate assets and analytics. | Product / Legal |
| 5 | Team/collaboration requirements — needed in MVP or Phase 2? | Product |
| 6 | Should background job processing (Redis + workers) be added in Phase 2 for long renders? | Eng |

> **End of specification:** This SRS is a living document; changes are tracked
in the revision history (Document Control) and require re-approval of affected sections.
