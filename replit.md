# DeepDive - Crash Game

## Overview

DeepDive is a real-time multiplayer "crash" gambling game with an underwater/submarine theme. Players place bets before each round, watch a multiplier rise in real-time, and must "cash out" before the multiplier crashes. The game features a canvas-based animated visualization, live bet tracking via WebSocket, provably fair crash point generation, and Replit Auth for authentication. Players start with a virtual balance (1000.00 units stored as cents).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (React + Vite)
- **Framework**: React with TypeScript, bundled via Vite
- **Routing**: Wouter (lightweight client-side router)
- **State Management**: TanStack React Query for server state, local React state for UI
- **Real-time Communication**: Native WebSocket connection to `/ws` endpoint for live game state updates, bet broadcasts, and cashout events
- **UI Components**: shadcn/ui component library (new-york style) built on Radix UI primitives with Tailwind CSS
- **Styling**: Tailwind CSS with CSS variables for theming. Dark "deep ocean" theme with custom color tokens defined in `client/src/index.css`
- **Game Rendering**: HTML5 Canvas API (`GameCanvas.tsx`) for animated submarine/multiplier visualization
- **Animations**: Framer Motion for UI transitions (history ribbon), canvas-confetti for cashout celebrations
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Backend (Express + Node.js)
- **Framework**: Express.js on Node.js with TypeScript (tsx runner)
- **Entry Point**: `server/index.ts` creates HTTP server, registers routes, sets up Vite dev middleware or static serving
- **Game Engine**: `server/game.ts` - Singleton `GameEngine` class managing game loop with states: `waiting` → `flying` → `crashed`. Uses provably fair crash point generation with server/client seeds. Broadcasts state via WebSocket at configurable tick rate (100ms)
- **WebSocket Server**: `ws` library, mounted at `/ws` path on the HTTP server. Handles real-time game state broadcasting to all connected clients
- **API Routes**: RESTful endpoints defined in `server/routes.ts`, with route contracts shared via `shared/routes.ts`
- **Build**: Custom build script (`script/build.ts`) using Vite for client and esbuild for server. Server bundles select dependencies for faster cold starts. Output goes to `dist/`

### Data Storage (PostgreSQL + Drizzle ORM)
- **Database**: PostgreSQL via `DATABASE_URL` environment variable
- **ORM**: Drizzle ORM with `drizzle-kit` for migrations
- **Schema Location**: `shared/schema.ts` and `shared/models/auth.ts`
- **Tables**:
  - `users` - User profiles (id, email, name, profile image, timestamps)
  - `sessions` - Server-side session storage for Replit Auth (sid, sess JSON, expiry)
  - `wallets` - Per-user balance tracking (integer amounts in cents, default 100000 = $1000.00)
  - `games` - Game rounds (status, crash point, server/client seeds, nonce, timestamps)
  - `bets` - Individual bets (userId, gameId, amount, multiplier, profit, auto-cashout, status)
- **Storage Layer**: `server/storage.ts` implements `IStorage` interface with `DatabaseStorage` class using Drizzle queries
- **Schema Push**: Use `npm run db:push` to sync schema to database

### Authentication (Replit Auth / OpenID Connect)
- **Integration**: Located in `server/replit_integrations/auth/`
- **Method**: OpenID Connect via Replit's OIDC provider with Passport.js
- **Session Store**: PostgreSQL-backed sessions via `connect-pg-simple`, stored in the `sessions` table
- **User Management**: Upsert pattern - creates user on first login, updates on subsequent logins
- **Client Hook**: `client/src/hooks/use-auth.ts` queries `/api/auth/user` endpoint
- **Required Environment Variables**: `DATABASE_URL`, `SESSION_SECRET`, `REPL_ID`, `ISSUER_URL` (defaults to Replit OIDC)

### Shared Code (`shared/`)
- **Schema**: Database table definitions and Zod validation schemas shared between client and server
- **Routes**: API route contracts (`shared/routes.ts`) with typed paths, methods, and Zod response schemas
- **WebSocket Events**: Event type constants (`WS_EVENTS`) shared for type-safe message handling

### Key API Endpoints
- `GET /api/games/current` - Current game state
- `GET /api/games/history` - Past game results
- `POST /api/games/bet` - Place a bet (amount in cents, optional auto-cashout multiplier)
- `POST /api/games/cashout` - Cash out active bet
- `GET /api/user/balance` - Get user's wallet balance
- `GET /api/auth/user` - Get authenticated user info
- `GET /api/login` - Initiate Replit Auth login
- `GET /api/logout` - Log out

### Development vs Production
- **Dev**: `npm run dev` runs tsx with Vite dev server middleware (HMR at `/vite-hmr`)
- **Build**: `npm run build` compiles client (Vite) and server (esbuild) to `dist/`
- **Production**: `npm start` serves pre-built static files from `dist/public`

## External Dependencies

- **PostgreSQL**: Primary database, connected via `DATABASE_URL` environment variable. Required for all data storage including sessions
- **Replit Auth (OpenID Connect)**: Authentication provider. Uses Replit's OIDC endpoint for user login. Requires `REPL_ID` and `SESSION_SECRET` environment variables
- **Google Fonts**: Rajdhani (display), Inter (body), DM Sans, Fira Code, Geist Mono loaded via CDN in HTML and CSS
- **NPM Packages of Note**: `ws` (WebSocket server), `passport` + `openid-client` (auth), `drizzle-orm` + `drizzle-kit` (ORM/migrations), `connect-pg-simple` (session store), `canvas-confetti` (celebration effects), `framer-motion` (animations), `wouter` (routing), `zod` (validation)