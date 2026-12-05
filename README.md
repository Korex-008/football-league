# University Football League Management Platform

> **Dedicated to the Mechatronics Department**  
> **Powered by Aurenix Technology**

A complete, production-ready, installable Progressive Web App (PWA) and multi-portal competition management platform built with **Next.js App Router**, **TypeScript**, **PostgreSQL / Neon PostgreSQL**, **Drizzle ORM**, **Tailwind CSS**, and **Zod**.

> **Zero Supabase:** This platform does not use Supabase for database or authentication. It connects strictly to PostgreSQL / Neon PostgreSQL via Drizzle ORM (`DATABASE_URL`) and implements native server-side authentication with `scrypt` password hashing and opaque SHA-256-hashed session tokens stored in PostgreSQL.

---

## Key Features

### Public Website (No Private Portal Links Exposed)
- **Home (`/`)**: Broadcast live scoreboard hero with SSE sync, quick navigation strip, announcements, active live matches, upcoming fixtures, recent results, league standings preview, Golden Boot & assist leaders, registered teams, and editorial news cards.
- **Match Centre (`/matches/[id]`)**: Dedicated match page with status badges (`scheduled`, `live`, `half_time`, `full_time`, `postponed`, `cancelled`), Server-Sent Events live updates + polling fallback, tactical SVG football pitch formation viewer, captains & substitutes, minute-by-minute event timeline, comparative match statistics, officials, Man of the Match, report & approved highlights (no autoplay), non-betting match prediction poll, MOTM supporter voting, `.ics` calendar reminder, and downloadable PDF match sheet.
- **Fixtures & Results (`/fixtures`)**: List and Calendar date-grouped views, multi-filter (competition, team, stage, date, status tabs), search, pagination, shareable links, `.ics` reminders, CSV & PDF export.
- **League Standings (`/standings`)**: Automatically recalculated inside PostgreSQL transactions using configurable scoring (`W/D/L`) and tie-break priority rules (including mini-league head-to-head and fair play), form guides, qualification/elimination zone indicators, group tables, Knockout Cup bracket viewer, CSV & PDF export.
- **Teams (`/teams` & `/teams/[slug]`)**: Configurable club names, logos, primary/secondary hex colours, management info, squad roster grouped by position, fixtures & results, team analytics, QR code modal, CSV & PDF squad exports.
- **Digital Player Profiles (`/players/[publicId]`)**: Unique permanent Digital Player ID (`UFL-2026-0001`), public metadata, current & archived previous-season stats, club transfer history, QR code modal. Private student/matriculation identifiers, DOB, and contact details are strictly excluded.
- **Statistics Hub (`/statistics`)**: Golden Boot, Assists, Clean Sheets, Appearances, Disciplinary Records, and Team Performance comparison with season/competition/team filters and CSV/PDF export.
- **News & Media (`/news` & `/news/[slug]`)**: Previews, reports, announcements, interviews, media gallery, search, social share.
- **Season Archives (`/archives`)**: Previous seasons, past champions, historical standings, top scorers, and archived results.
- **Supporter Hub (`/supporters`)**: Favourite team selection, saved match reminders (`.ics` + optional browser notifications), offline cache visibility, queued safe supporter vote sync, downloadable CSV fixture/table packs.

### Role-Based Private Portals (Hidden from Public Navigation, `Cache-Control: no-store, private`)
- **`/admin` — Super Admin & Competition Admin Portal**: Account & role provisioning (with CSPRNG one-time passwords), configurable branding & PWA announcements, Teams CRUD + logo uploads + club colours, Digital Player ID registry with duplicate prevention, Seasons / Competitions / Tie-Break Rules / Venues, Fixtures & Official Assignment, Official Score & Live Event Console (triggers transactional recalculation), Lineup / Registration / Transfer / Official Match Report approval queues, Audit Logs, CSV & JSON snapshot exports.
- **`/coach` — Individual Coach Portal** *(strictly server-side team-isolated)*: Interactive drag-and-drop SVG football pitch lineup editor (`4-3-3`, `4-4-2`, `4-2-3-1`, `3-5-2`, `3-4-3`, `5-3-2`, `4-1-4-1`), Starting XI & Substitutes, Captain (`C`) & Goalkeeper (`GK`), save draft, submit for approval, view rejection reasons & resubmit, locked after kickoff, request player registration/correction/transfer, team stats.
- **`/official` — Referee / Match Official Portal** *(assigned matches only)*: Record match events, enter statistics, report postponements/incidents, submit official match reports for administrator verification.
- **`/newsroom` — PRO / Newsroom Portal**: Compose/edit/publish/archive editorial articles, publish official announcements, upload verified images & manage media library (cannot edit scores/standings).
- **`/manager` — Team Manager Portal** *(strictly server-side team-isolated)*: Update permitted team info, view squad & fixtures, submit player registration & transfer requests (cannot bypass admin approval).
- **`/account` — Account Management**: Update profile, change password (rotates/revokes older sessions), inspect roles/permissions, logout all devices.

---

## Technology Stack & Documented Versions

| Layer | Package | Version |
|---|---|---|
| Framework | `next` (App Router) | `16.4.6` |
| UI Runtime | `react`, `react-dom` | `19.2.6` |
| Language | `typescript` | `5.9.3` |
| Database & ORM | `drizzle-orm`, `pg`, `@neondatabase/serverless` | `0.45.2` / `8.20.0` |
| Styling | `tailwindcss`, `@tailwindcss/postcss` | `4.1.17` |
| Validation | `zod` | latest installed |
| Icons | `lucide-react` | latest installed |
| QR Codes | `qrcode` | latest installed |
| PDF Exports | `jspdf`, `jspdf-autotable` | latest installed |

---

## Live Match Updates Note (Neon PostgreSQL)

Neon PostgreSQL is a serverless relational database — it is **not** a native realtime pub/sub broker. Live match updates are implemented via a server-driven **Server-Sent Events (SSE)** route (`GET /api/matches/[id]/stream`) that politely queries PostgreSQL only when matches are active, sends heartbeat comments, and closes gracefully after ~50 seconds for Vercel serverless compatibility (allowing `EventSource` to reconnect smoothly). Clients automatically fall back to low-frequency polling (15s, paused when the tab is hidden or when **Low-Data Mode** is enabled).

---

## Image Storage Policy

Binary image files are **never** stored inside PostgreSQL.
- `POST /api/uploads` validates MIME type, binary magic bytes (JPEG, PNG, WEBP only; SVG rejected to prevent XSS), and a 3 MB size limit.
- When `BLOB_READ_WRITE_TOKEN` is set (Vercel production), images are stored in Vercel Blob storage.
- In local / Node server environments without Blob tokens, validated images are saved to `public/uploads/` with randomized filenames.
- Only the public URL string and file metadata are stored in PostgreSQL (`media_assets`, `teams.logo_url`, `players.photo_url`, `news_articles.cover_image_url`).

---

## Setup & Deployment Instructions

### 1. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your **Neon PostgreSQL** connection string:

```bash
cp .env.example .env
```

Set `DATABASE_URL` to your Neon pooled connection string (include `?sslmode=require`).

### 2. Install Dependencies & Apply Database Schema

```bash
npm install
npx drizzle-kit generate
npx drizzle-kit push
```

### 3. Seed Roles, Default Settings & Clearly Labelled Sample Data

```bash
npx tsx src/db/seed.ts
```

> All seeded teams, players, matches, archives, and news items are marked `is_sample = true` and clearly labelled `(Sample)`. No default administrator passwords are hardcoded in the seed script.

### 4. Secure First-Time Super Admin Creation Procedure

Choose **either** of these secure approaches (no hardcoded passwords!):

1. **Interactive Web Setup (`/setup`) — Recommended:**
   - Optionally set `SETUP_TOKEN="<random-64-hex>"` in your server `.env` / Vercel project environment variables.
   - Visit `https://your-domain.com/setup`.
   - Enter your full name, admin email, strong password (10+ characters with uppercase, lowercase, and a number), and `SETUP_TOKEN` (if configured).
   - Once the first Super Admin is created, **`/setup` and `POST /api/auth/setup` permanently lock** and return `403 Forbidden`.

2. **Environment-Driven Seed Provisioning:**
   ```bash
   INITIAL_ADMIN_EMAIL="admin@university.edu" \
   INITIAL_ADMIN_PASSWORD="<strong-secret-password>" \
   INITIAL_ADMIN_NAME="League Administrator" \
   npx tsx src/db/seed.ts
   ```

3. **Optional Local Demo Role Accounts (Random One-Time Passwords):**
   To generate random cryptographic passwords for testing all portals locally:
   ```bash
   npx tsx src/db/create-demo-accounts.ts
   ```
   Passwords are printed once to stdout and never stored in source code.

### 5. Deploy to Vercel + Neon PostgreSQL
1. Create a Neon project at `https://neon.tech` and copy your `DATABASE_URL` (pooled, `sslmode=require`).
2. Import the repository into Vercel.
3. Add `DATABASE_URL`, `NEXT_PUBLIC_APP_URL` (HTTPS origin), `SETUP_TOKEN`, and optionally `BLOB_READ_WRITE_TOKEN` (for serverless image uploads).
4. Push schema & run seed against Neon (`npx drizzle-kit push && npx tsx src/db/seed.ts`).
5. Complete `/setup` over HTTPS to create your production Super Admin account, then navigate to `/admin` → **Branding & PWA** to configure official institution, department, and competition branding.

---

## PWA Implementation & iOS Limitations

- **Manifest**: `public/manifest.webmanifest` (`display: "standalone"`, `start_url: "/"`, `scope: "/"`, `theme_color: "#0B1120"`, maskable & standard PNG icons in `192x192` and `512x512`, plus app shortcuts).
- **Service Worker**: `public/sw.js` with strict caching policies:
  - **Cache-First**: `/_next/static/`, `/icons/`, `/images/`, fonts.
  - **Network-First with Cache Fallback**: Safe public pages and `/api/public/*` read-only GET endpoints.
  - **Offline Fallback**: `/offline` lists previously cached public URLs available on the device.
  - **NEVER Cached**: `/admin`, `/coach`, `/official`, `/newsroom`, `/manager`, `/account`, `/auth`, `/setup`, private `/api/*` routes, SSE `/stream` routes, non-GET requests, or responses containing `Cache-Control: no-store` / `private` / `Set-Cookie`.
  - **Safe Updates**: New Service Workers wait until the user taps **Update** (`SKIP_WAITING`), preventing mid-session corruption while editing lineups or forms.
  - **Offline Queue**: Only non-sensitive public supporter actions (`prediction`, `motm_vote`) are queued when offline and replayed with server-side validation on reconnect.
- **iOS Safari Add to Home Screen Behaviour**:
  - iOS Safari does **not** fire `beforeinstallprompt`. Our `PwaProvider` detects iOS devices outside standalone mode and displays an accessible step-by-step **Share → Add to Home Screen** instructional modal.
  - Apple touch icon (`180x180`) and `apple-mobile-web-app-capable` metadata are configured.
  - iOS Web Push requires iOS 16.4+ *and* installation to the Home Screen; push notifications remain strictly optional.

---

## Testing & Verification

Run the automated workflow verification suite covering database integrity, password hashing, RBAC permissions, coach team isolation, duplicate player prevention, lineup workflow, transactional standings recalculation, tie-breakers, and private data exclusion:

```bash
npx tsx tests/verify-platform.ts
```

Run full typegen, TypeScript check, and production build:

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

---

## Database Backup & Recovery Guidance (Neon PostgreSQL)

1. **Neon Built-In Point-in-Time Recovery (PITR) & Branching**:
   - Neon automatically maintains WAL history so you can restore or branch your database to any timestamp before an accidental edit.
   - Before running schema migrations during an active season, create a Neon branch snapshot (`neonctl branches create --name pre-migration`).
2. **Logical SQL Backups (`pg_dump`)**:
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --no-owner --file="ufl-backup-$(date +%Y%m%d-%H%M).dump"
   ```
3. **Restore (`pg_restore`)**:
   ```bash
   pg_restore --clean --if-exists --no-owner --dbname="$TARGET_DATABASE_URL" ufl-backup-YYYYMMDD-HHMM.dump
   ```
4. **Application-Level Competition Export**:
   - Super Admins can also download JSON competition snapshots and CSV tables (standings, fixtures, player registry, audit logs) directly from `/admin` → **Overview**.
