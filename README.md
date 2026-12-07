# SalesSync

**SalesSync** is a lightweight, unified full-stack DSA (Direct Selling Agent) Sales & AI Calling Management platform. It centralizes multi-city lead management, conversation timelines, product demo scheduling, follow-up tracking, calling eligibility enforcement, and a prioritized outbound Calling Queue—built cleanly to integrate with Node.js workflows, n8n, and voice engines such as Pipecat.

---

## Key Features

- **Unified Sales Dashboard:** Real-time PostgreSQL metrics for Total DSAs, Interested DSAs, Conversations Completed, Demos Scheduled, Pending Follow-ups, Converted DSAs, and Not Interested leads, plus Recent Activity, Upcoming Demos, Today's/Pending Follow-ups, Recent Conversations, and quick-action modals.
- **Central Multi-City Lead Database (`dsas`):** Stores all DSAs across all cities and states in a single PostgreSQL table with normalized duplicate mobile number prevention (`UNIQUE`), search (name, mobile, business), and filtering by city, state, sales status, calling eligibility, and priority.
- **Dedicated DSA Profiles & Conversation History:** Chronological (newest-first) conversation timeline supporting Phone Calls, WhatsApp, In-person meetings, and future AI calls; captures summaries, detailed notes, DSA questions, objections, interest levels, outcomes, and next actions.
- **Separated Sales Status & Calling Eligibility:**
  - **Sales Status:** `New Lead`, `Contacted`, `Interested`, `Follow-up Required`, `Demo Scheduled`, `Demo Completed`, `Converted`, `Not Interested`, `Do Not Contact`
  - **Calling Eligibility:** `Eligible`, `Scheduled`, `In Progress`, `Temporarily Blocked`, `Completed`, `Excluded`
  - Automatically evaluated from consent/calling permission (`Granted` / `Pending` / `Revoked`), Do Not Contact flags, phone number validity, active call locks, retry limits, future follow-up schedules (preventing early calls), and configurable permitted calling hours.
  - `Not Interested` leads remain excluded unless explicitly reactivated with new valid calling permission.
- **Central Calling Queue:** Automatically identifies callable leads without mandatory campaigns and prioritizes them in exact order:
  1. Follow-ups due now
  2. Eligible new leads
  3. High-priority leads
  4. Older leads not contacted recently
  Includes quick views (`Ready to Call`, `Follow-ups Due`, `New Leads`, `Retry Required`, `All Leads`) and filters by city, state, sales status, and priority.
- **Demo & Follow-up Management:** Schedule, reschedule, cancel, or complete demos (automatically updating DSA status to `Demo Scheduled` / `Demo Completed`) and track Today's, Upcoming, Overdue, and Completed follow-ups.
- **AI Calling Integration Readiness (n8n / Pipecat):** Ready-to-use PostgreSQL tables (`calls`, `call_recordings`, `call_transcripts`) and authenticated/secret-protected REST endpoints for outbound call dispatch and post-call webhook ingestion.
- **JWT Authentication & Settings:** Secure registration/login (`bcryptjs` + `jsonwebtoken`), profile & password management, and configurable calling hours & retry policy (`calling_settings`).

---

## Tech Stack

- **Frontend:** React.js (JavaScript) + Vite + Tailwind CSS + Lucide React + React Router
- **Backend:** Node.js + Express.js (JavaScript)
- **Database:** PostgreSQL (`pg` / `node-postgres`)
- **Authentication:** JWT (`jsonwebtoken` + `bcryptjs`)

---

## Project Structure

```text
SalesSync/
├── package.json                  # Unified dependencies and scripts
├── .env.example                  # Environment variable template
├── .gitignore
├── index.html                    # Vite HTML entry
├── vite.config.mjs               # Vite config & /api proxy
├── tailwind.config.js
├── postcss.config.js
├── scripts/
│   └── dev.js                    # Starts Express + Vite together
├── server/
│   ├── app.js                    # Express app, routes, and dist/ static serving
│   ├── server.js                 # Server entry point & DB initialization
│   ├── constants.js              # Status enums & phone validation helpers
│   ├── config/
│   │   └── db.js                 # PostgreSQL connection pool
│   ├── db/
│   │   ├── schema.sql            # Core 8-table PostgreSQL schema
│   │   ├── migrations.sql        # Idempotent schema migrations & calling_settings
│   │   └── init.js               # Schema + migration runner
│   ├── middleware/
│   │   ├── auth.js               # JWT & AI webhook secret verification
│   │   └── errorHandler.js
│   ├── services/
│   │   └── eligibility.service.js# Calling eligibility evaluation & sync engine
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── dashboard.controller.js
│   │   ├── dsa.controller.js
│   │   ├── conversation.controller.js
│   │   ├── demo.controller.js
│   │   ├── followup.controller.js
│   │   ├── queue.controller.js
│   │   └── call.controller.js
│   └── routes/
│       ├── auth.routes.js
│       ├── dashboard.routes.js
│       ├── dsa.routes.js
│       ├── conversation.routes.js
│       ├── demo.routes.js
│       ├── followup.routes.js
│       ├── queue.routes.js
│       ├── call.routes.js
│       └── webhook.routes.js
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── index.css
    ├── api/
    │   └── client.js
    ├── constants/
    │   └── statuses.js
    ├── context/
    │   └── AuthContext.jsx
    ├── components/
    │   ├── ConfirmDialog.jsx
    │   ├── ConversationModal.jsx
    │   ├── DemoModal.jsx
    │   ├── DsaFormModal.jsx
    │   ├── FollowupModal.jsx
    │   ├── Layout.jsx
    │   ├── Modal.jsx
    │   ├── Sidebar.jsx
    │   └── StatusBadge.jsx
    └── pages/
        ├── CallHistoryPage.jsx
        ├── CallingQueuePage.jsx
        ├── ConversationsPage.jsx
        ├── DashboardPage.jsx
        ├── DemosPage.jsx
        ├── DsaProfilePage.jsx
        ├── DsasPage.jsx
        ├── FollowupsPage.jsx
        ├── LoginPage.jsx
        └── SettingsPage.jsx
```

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended)
- **PostgreSQL** (v14+ recommended)

### 1. Clone & Install

```bash
git clone https://github.com/yash-newversion/SalesSync.git
cd SalesSync
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and update values for your environment:

```bash
cp .env.example .env
```

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dsa_sales
JWT_SECRET=change-this-to-a-long-random-secret-in-production
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173

# Future AI Calling Integration (n8n / Pipecat)
AI_CALL_DISPATCH_URL=
AI_WEBHOOK_SECRET=change-this-webhook-secret
```

### 3. Database Setup

Create the PostgreSQL database and initialize the schema + migrations:

```sql
CREATE DATABASE dsa_sales;
```

```bash
npm run db:init
```

*(The server also executes schema and migration initialization automatically on startup.)*

### 4. Run the Application

**Development mode (runs Express API on `:5000` + Vite UI on `:5173`):**

```bash
npm run dev
```

**Production build & single-port server (`:5000`):**

```bash
npm run build
npm start
```

---

## Core API Endpoints

- `GET /api/health` — Server and PostgreSQL health check
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` — JWT authentication
- `GET /api/dashboard` — Live sales summary counts, recent activity, upcoming demos, follow-ups, recent conversations
- `GET/POST /api/dsas`, `GET/PUT/DELETE /api/dsas/:id`, `PATCH /api/dsas/:id/status`, `PATCH /api/dsas/:id/calling-controls`, `POST /api/dsas/:id/reactivate` — Central multi-city DSA CRUD & eligibility controls
- `GET/POST /api/conversations`, `DELETE /api/conversations/:id` — Conversation history
- `GET/POST /api/demos`, `PUT/DELETE /api/demos/:id` — Demo booking & status management
- `GET/POST /api/followups`, `PUT/DELETE /api/followups/:id` — Follow-up tracking & eligibility sync
- `GET /api/calling-queue`, `GET/PUT /api/calling-queue/settings` — Prioritized calling queue & calling hours policy
- `GET /api/calls`, `POST /api/calls/initiate`, `POST /api/calls/:id/recording`, `POST /api/calls/:id/transcript` — AI call management (enforces `Eligible` status)
- `POST /api/webhooks/ai-call` — Post-call AI webhook (`x-webhook-secret` header) for n8n / Pipecat integration
