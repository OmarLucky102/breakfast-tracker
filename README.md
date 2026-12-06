# 🍳 Breakfast Tracker

> A simple, modern, and responsive web application designed for friends who order breakfast together.

Breakfast Tracker makes morning group ordering effortless. Group members can submit their individual breakfast orders, pick dishes, specify quantities, add special preparation notes (e.g., *"extra tahini"*, *"warm bread"*), and immediately see their calculated order total in **EGP**. 

The **Order Manager Dashboard** provides a centralized control screen with a **Consolidated Shopping List** (summing up the total quantities of each food item across all friends), individual member order cards, group statistics, and a one-click printable order sheet for the restaurant.

---

## 🏗️ Architecture & Strict Layer Separation

Breakfast Tracker strictly enforces a clean architectural separation between Frontend, Backend, and Database:

```
breakfast-tracker/
│
├── frontend/                     # React + Vite Client
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/           # Reusable UI components (Sidebar, Toast, etc.)
│   │   ├── pages/                # Main pages (Dashboard, PlaceOrder, OrderOverview, History, Members)
│   │   ├── services/
│   │   │   └── api.js            # Centralized REST API client
│   │   ├── hooks/
│   │   ├── utils/                # Formatters and client helpers
│   │   ├── App.jsx               # App navigation & state management
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── backend/                      # Node.js + Express REST API
│   ├── src/
│   │   ├── routes/               # Express route definitions
│   │   ├── controllers/          # HTTP request handlers
│   │   ├── services/             # Business logic & SQL calculations
│   │   ├── database/
│   │   │   ├── db.js             # SQLite connection & auto-seeding
│   │   │   └── migrations/
│   │   │       └── schema.sql    # SQLite DDL schema
│   │   ├── middlewares/          # Error handling & logging
│   │   ├── utils/                # Custom error classes
│   │   └── server.js             # Express application entry point
│   ├── package.json
│   └── .env
│
├── .gitignore
└── README.md
```

### Layer Principles:
- **Frontend**: Presentation and user interaction only. Communicates exclusively via HTTP REST API (`/api/*`). Does not access SQLite or backend files directly.
- **Backend**: Business logic, request validation, and authoritative calculation of item and session totals. Accesses SQLite via `better-sqlite3`.
- **Database**: 4 normalized SQLite tables (`members`, `breakfast_sessions`, `orders`, `order_items`).

---

## 🚀 Getting Started

### Prerequisites
- **Node.js**: v18, v20, or v22 LTS recommended
- **npm**: v9+

---

### 1. Backend Setup & Run

Open a terminal and navigate to the backend directory:

```bash
cd backend
npm install
npm run dev
```

The backend server starts on **http://localhost:5000**.
On initial startup, it automatically creates the SQLite database (`src/database/breakfast.db`) and seeds demonstration data (members, past session, and an active session with sample orders).

---

### 2. Frontend Setup & Run

Open a separate terminal and navigate to the frontend directory:

```bash
cd frontend
npm install
npm run dev
```

The frontend client starts on **http://localhost:5173** (or http://localhost:3000).
Vite proxies all `/api` calls directly to the Express backend at `http://localhost:5000`.

---

## 🌟 Key Features

### 1. 📊 Dashboard
- Today's breakfast session status banner (*Ordering Open* vs *Completed*).
- Stat cards: Total Group Expenses (EGP), Orders Submitted, Total Items, and Group Members.
- Quick action buttons to submit an order or open the Order Manager view.
- Live feed of placed orders with item breakdowns and notes.

### 2. 📝 Place / Edit Breakfast Order
- Select member name from the group.
- **Enforces Rule 1**: Each member can have only 1 order per session (warns and provides quick button to edit their existing order if already submitted).
- Add multiple food items per order with live quantity increment/decrement.
- Quick-add favorites chips for classic Egyptian breakfast items (*Foul, Taameya, Eggs, French Fries, Baba Ghanoush, Cheese, Pickles, Bread*).
- Optional special instructions / comments (*"Extra tahini please", "Warm bread"*).
- Instant automatic subtotal and total calculation in **EGP**.

### 3. 👨‍🍳 Order Manager Dashboard (Order Overview)
- **The most critical feature**: Designed specifically for the friend placing the restaurant order.
- **Consolidated Shopping List**: Automatically combines identical food items (case-insensitive) and sums their total quantities:
  - e.g. Foul: 7 qty, Taameya: 15 qty, Eggs: 4 qty, Cheese: 3 qty.
  - Interactive checkboxes to mark items as purchased at the restaurant.
- **Member Order Cards**: Individual cards for each person showing their items, quantities, prices, special comments, and bill.
- **Print Order Sheet**: Custom print layout (`@media print`) that generates a clean physical or PDF receipt/order sheet.
- **Session Controls**: Mark session as completed (locks session as read-only) or reopen session.

### 4. 📅 History
- Browse past breakfast sessions with their dates, participation count, and total expenses.
- Open any session to view its full consolidated food list and individual member receipts.
- Start a new breakfast session for any date.

### 5. 👥 Member Management
- Add new group friends.
- Search and filter members.
- View total orders placed and all-time expenses per member.
- Edit names and remove members with validation rules.

---

## 🗄️ Database Schema

The database uses SQLite with WAL mode and foreign key constraints enabled:

```sql
CREATE TABLE members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE breakfast_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed')),
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES breakfast_sessions(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    comment TEXT DEFAULT '',
    total_price REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(session_id, member_id)
);

CREATE TABLE order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity > 0),
    unit_price REAL NOT NULL CHECK(unit_price >= 0),
    total_price REAL NOT NULL CHECK(total_price >= 0)
);
```

---

## 🔌 REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health status |
| `GET` | `/api/members` | Get all members with statistics |
| `POST` | `/api/members` | Add a new group member |
| `PUT` | `/api/members/:id` | Update member name |
| `DELETE` | `/api/members/:id` | Delete member |
| `GET` | `/api/sessions` | List all breakfast sessions |
| `GET` | `/api/sessions/current` | Get today's or current active session |
| `GET` | `/api/sessions/:id` | Get session by ID |
| `GET` | `/api/sessions/:id/overview` | Full order manager overview (orders, consolidated list, summary) |
| `POST` | `/api/sessions` | Create a new session for a date |
| `PATCH` | `/api/sessions/:id/status` | Update session status (`active` / `completed`) |
| `GET` | `/api/orders/:id` | Get specific order with items |
| `POST` | `/api/orders` | Submit new order (validates 1 order/member, calculates authoritative totals) |
| `PUT` | `/api/orders/:id` | Update an existing order |
| `DELETE` | `/api/orders/:id` | Delete an order |

---

## 🎨 Design Direction

- **Warm Breakfast Palette**: Cream and off-white background (`#FFFDF9`, `#FAF5ED`), honey/amber accents (`#F59E0B`, `#D97706`), warm egg/toast tones.
- **Typography**: Plus Jakarta Sans for friendly and crisp readability.
- **Responsive**: Fully optimized for desktop, tablets, and mobile devices with interactive slide-out navigation.
- **Printing**: Integrated `@media print` stylesheets for print and PDF generation.

---

## 📄 License
MIT
