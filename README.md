# 🍳 Breakfast Tracker

> A modern, responsive, real-time web application for groups of friends ordering breakfast together — featuring **Google OAuth login**, **Restaurants & Menus**, **Group Voting**, **Round Leader controls**, **Delivery Fee splitting**, **Payment tracking**, and **WebSocket live sync**.

---

## 🏗️ Architecture & Strict Layer Separation

Breakfast Tracker keeps Frontend, Backend, and SQLite strictly separated:

```
breakfast-tracker/
│
├── frontend/                     # React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/           # Sidebar, Toast, StartRoundModal, PollVotingCard
│   │   ├── hooks/                # useRealtimeEvent (WebSocket listener hook)
│   │   ├── pages/                # Login, Dashboard, PlaceOrder, OrderOverview, Restaurants, History, Members
│   │   ├── services/
│   │   │   ├── api.js            # Centralized REST client (Bearer token auth)
│   │   │   └── realtime.js       # WebSocket event/listener client
│   │   ├── utils/
│   │   │   ├── formatters.js
│   │   │   └── whatsappFormatter.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js            # Proxies /api and /ws to Express
│
├── backend/                      # Node.js + Express + ws + SQLite
│   ├── src/
│   │   ├── routes/               # authRoutes, memberRoutes, restaurantRoutes, sessionRoutes, orderRoutes
│   │   ├── controllers/          # HTTP request handlers + WebSocket event emission
│   │   ├── services/             # Business logic, RBAC checks & authoritative SQL totals
│   │   ├── database/
│   │   │   ├── db.js             # SQLite connection, safe migrations & seeding
│   │   │   └── migrations/
│   │   │       └── schema.sql    # Normalized SQLite schema
│   │   ├── middlewares/          # authMiddleware (JWT / requireAuth), errorHandler
│   │   ├── utils/                # errors.js, token.js, realtime.js (WebSocket server)
│   │   └── server.js             # Express + HTTP + WebSocket entry point
│   ├── .env.example
│   └── package.json
│
├── .gitignore
├── package.json                  # Root concurrently dev script
├── start-windows.bat             # One-click Windows launcher
└── README.md
```

---

## 🚀 Setup & Running

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in both `backend/` and `frontend/`:

**`backend/.env`**:
```env
PORT=5000
NODE_ENV=development
DB_PATH=./breakfast.db

GOOGLE_CLIENT_ID=<your-google-client-id>
GOOGLE_CLIENT_SECRET=<your-google-client-secret>
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
FRONTEND_URL=http://localhost:5173
JWT_SECRET=<your-long-random-secret>
```

**`frontend/.env`**:
```env
VITE_API_BASE_URL=/api
VITE_GOOGLE_CLIENT_ID=<your-google-client-id>
```

> **Google Cloud Console URLs:**
> - Authorized JavaScript origins: `http://localhost:5173`
> - Authorized redirect URIs: `http://localhost:5000/api/auth/google/callback`
> - If your app is in **Testing** mode on Google Cloud Console, add your friends' Gmail accounts under **OAuth consent screen → Test users**.

### 2. Install Dependencies & Run

**Option A — Root Command (starts Backend + Frontend together):**
```powershell
npm install
cd backend; npm install; cd ..
cd frontend; npm install; cd ..
npm run dev
```

**Option B — Independent Terminals:**
```powershell
# Terminal 1 (Backend + WebSocket on port 5000)
cd backend
npm install
npm run dev

# Terminal 2 (Frontend on port 5173)
cd frontend
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser.

---

## 🌟 Features Overview (Phases 1–3)

### 1. 🔐 Google OAuth Login (Only Authentication Method)
- Users authenticate via Google OAuth 2.0 (either the Google Sign-In button or the backend OAuth redirect flow).
- Accounts are automatically linked/created in `members` with name, email, Google ID, and profile avatar.
- All protected REST endpoints require a valid signed JWT (`Authorization: Bearer <token>`).

### 2. 🍽️ Restaurants & Menus
- Manage breakfast spots (`name`, `phone`, `default_delivery_fee`, `notes`) and categorized menu dishes/prices.
- Starter Egyptian breakfast spots (*El Tahrir / Neama*, *Gad*, *Kazoza*) are seeded automatically on startup.
- Order items link optionally to `menu_item_id` while saving a snapshot of `item_name` and `unit_price` so historical bills stay accurate even if menu prices change later.

### 3. 👑 Round Leader & Group Voting (Direct or Poll Mode)
- **Direct Pick**: Any signed-in member opens a round, picks a restaurant, and becomes the **Round Leader**.
- **Group Vote (Poll Mode)**: Leader chooses 2+ candidate restaurants (`status = 'voting'`). Friends cast/change votes live, and the Leader clicks **Pick Winner & Open Ordering** to start ordering.
- **Role Guardrails**: Round Leader controls (`Lock Orders`, `Complete Round`, `Close Poll`, `Delivery Fee`, `Split Mode`, `Mark Paid`) are enforced on both the backend (`403 Forbidden`) and UI.

### 4. ⚡ Event-Driven Real-Time Sync (WebSockets)
- Uses WebSockets (`/ws`) with event listeners instead of polling.
- Live updates and toast alerts fire instantly across all connected browsers when a round opens, someone votes, an order is submitted/updated/deleted, payment status changes, or orders are locked.

### 5. 💸 Delivery Split, Payment Tracking & WhatsApp Export
- **Delivery Split**: Supports **Equal Split** or **Proportional Split** (by each member's food subtotal).
- **Payment Handles**: Members can save an **InstaPay / Vodafone Cash** handle displayed when they lead a round.
- **Paid / Unpaid Tracking**: Leader tracks collected cash vs. remaining balance on each member card.
- **Repeat My Last Order**: Autofill your previous order items & notes in 1 click.
- **Waiting On**: Displays friends who haven't voted or submitted their order yet.
- **Copy for WhatsApp & Print Sheet**: Copies a formatted WhatsApp group summary or prints a clean restaurant sheet.

---

## 🗄️ Database Schema (SQLite)

Tables in [schema.sql](file:///d:/foodOrder/backend/src/database/migrations/schema.sql):
- `members` (`id`, `name`, `email`, `google_id`, `avatar_url`, `payment_info`, `created_at`)
- `restaurants` (`id`, `name`, `phone`, `default_delivery_fee`, `notes`, `created_at`)
- `menu_items` (`id`, `restaurant_id`, `name`, `price`, `category`, `is_available`, `created_at`)
- `breakfast_sessions` (`id`, `session_date`, `leader_id`, `restaurant_id`, `delivery_fee`, `delivery_split_mode`, `status`, `created_at`)
- `session_poll_options` (`id`, `session_id`, `restaurant_id`)
- `restaurant_votes` (`id`, `session_id`, `restaurant_id`, `member_id`, `created_at`)
- `orders` (`id`, `session_id`, `member_id`, `comment`, `total_price`, `is_paid`, `created_at`)
- `order_items` (`id`, `order_id`, `menu_item_id`, `item_name`, `quantity`, `unit_price`, `total_price`)

---

## 🔌 REST & WebSocket Reference

### Public Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service & SQLite database health check |
| `GET` | `/api/auth/config` | Google OAuth client configuration status |
| `GET` | `/api/auth/google/url` | Generate Google OAuth redirect URL |
| `GET` | `/api/auth/google/callback` | Google OAuth callback & token redirect |
| `POST` | `/api/auth/google/verify` | Verify Google ID token credential |
| `GET` | `/api/auth/me` | Get currently authenticated user |
| `POST` | `/api/auth/logout` | Sign out |

### Protected Endpoints (`Authorization: Bearer <token>`)
| Method | Endpoint | Description |
|---|---|---|
| `GET/POST/PUT/DELETE` | `/api/members` | Manage group members & payment handles |
| `GET/POST/PUT/DELETE` | `/api/restaurants` | Manage restaurants & menu items (`/items`) |
| `GET/POST` | `/api/sessions` | List rounds / open round (Direct or Vote mode) |
| `GET` | `/api/sessions/current` | Get active/voting/locked/today round |
| `GET` | `/api/sessions/:id/overview` | Full round overview, consolidated list, split totals & missing members |
| `POST` | `/api/sessions/:id/vote` | Cast or change restaurant vote |
| `POST` | `/api/sessions/:id/close-poll` | Close vote & open ordering *(Round Leader)* |
| `PATCH` | `/api/sessions/:id/round` | Update restaurant, delivery fee, split mode, or claim lead *(Round Leader)* |
| `PATCH` | `/api/sessions/:id/status` | Transition status (`voting` / `active` / `locked` / `completed`) *(Round Leader)* |
| `GET` | `/api/orders/last` | Fetch member's previous order for quick repeat |
| `GET/POST/PUT/DELETE` | `/api/orders` | Create, edit, or delete orders *(Owner or Round Leader)* |
| `PATCH` | `/api/orders/:id/paid` | Mark order Paid / Unpaid *(Round Leader)* |

### WebSocket Events (`ws://<host>/ws`)
`connected`, `session:created`, `session:updated`, `session:status_changed`, `vote:updated`, `order:created`, `order:updated`, `order:paid_updated`, `order:deleted`, `restaurant:updated`, `member:updated`
