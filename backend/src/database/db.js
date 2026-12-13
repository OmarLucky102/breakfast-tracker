import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH || path.join(__dirname, 'breakfast.db');
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let dbInstance;

try {
  const { default: BetterSqlite3 } = await import('better-sqlite3');
  dbInstance = new BetterSqlite3(dbPath);
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');
  console.log('Connected to SQLite via better-sqlite3');
} catch (err) {
  console.log(`Notice: better-sqlite3 native binary not available for Node ${process.version}. Seamlessly using Node built-in node:sqlite engine.`);
  const { DatabaseSync } = await import('node:sqlite');
  dbInstance = new DatabaseSync(dbPath);

  dbInstance.exec('PRAGMA foreign_keys = ON;');
  try {
    dbInstance.exec('PRAGMA journal_mode = WAL;');
  } catch (e) {}

  if (!dbInstance.pragma) {
    dbInstance.pragma = (str) => {
      try {
        dbInstance.exec(`PRAGMA ${str};`);
      } catch (e) {}
    };
  }

  if (!dbInstance.transaction) {
    dbInstance.transaction = (fn) => {
      return (...args) => {
        dbInstance.exec('BEGIN');
        try {
          const result = fn(...args);
          dbInstance.exec('COMMIT');
          return result;
        } catch (e) {
          dbInstance.exec('ROLLBACK');
          throw e;
        }
      };
    };
  }
}

export const db = dbInstance;

function migrateExistingDatabase() {
  const getColumns = (table) =>
    db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);

  const tableExists = (table) =>
    Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table));

  db.exec('PRAGMA foreign_keys = OFF;');
  try {
    db.exec('BEGIN;');

    // 1. Migrate members table (OAuth + payment_info)
    if (tableExists('members')) {
      const cols = getColumns('members');
      if (!cols.includes('email') || !cols.includes('google_id') || !cols.includes('avatar_url')) {
        db.exec(`
          CREATE TABLE members_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL COLLATE NOCASE,
            email TEXT UNIQUE COLLATE NOCASE,
            google_id TEXT UNIQUE,
            avatar_url TEXT,
            payment_info TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
          );
          INSERT INTO members_new (id, name, created_at)
          SELECT id, name, created_at FROM members;
          DROP TABLE members;
          ALTER TABLE members_new RENAME TO members;
        `);
      } else if (!cols.includes('payment_info')) {
        db.exec("ALTER TABLE members ADD COLUMN payment_info TEXT DEFAULT '';");
      }
    }

    // 2. Migrate breakfast_sessions (leader_id, restaurant_id, delivery_fee, delivery_split_mode, voting status)
    if (tableExists('breakfast_sessions')) {
      const tableMeta = db
        .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='breakfast_sessions'")
        .get();
      const cols = getColumns('breakfast_sessions');
      const needsRebuild =
        !cols.includes('leader_id') ||
        !cols.includes('restaurant_id') ||
        !cols.includes('delivery_fee') ||
        !cols.includes('delivery_split_mode') ||
        !tableMeta?.sql?.includes("'voting'") ||
        !tableMeta?.sql?.includes("'locked'");

      if (needsRebuild) {
        const selectLeader = cols.includes('leader_id') ? 'leader_id' : 'NULL';
        const selectRest = cols.includes('restaurant_id') ? 'restaurant_id' : 'NULL';
        const selectFee = cols.includes('delivery_fee') ? 'delivery_fee' : '0';
        const selectSplit = cols.includes('delivery_split_mode')
          ? 'delivery_split_mode'
          : "'equal'";

        db.exec(`
          CREATE TABLE breakfast_sessions_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_date TEXT NOT NULL,
            leader_id INTEGER,
            restaurant_id INTEGER,
            delivery_fee REAL NOT NULL DEFAULT 0 CHECK(delivery_fee >= 0),
            delivery_split_mode TEXT NOT NULL DEFAULT 'equal' CHECK(delivery_split_mode IN ('equal', 'proportional')),
            status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('voting', 'active', 'locked', 'completed')),
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (leader_id) REFERENCES members(id) ON DELETE SET NULL,
            FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE SET NULL
          );
          INSERT INTO breakfast_sessions_new (id, session_date, leader_id, restaurant_id, delivery_fee, delivery_split_mode, status, created_at)
          SELECT id, session_date, ${selectLeader}, ${selectRest}, ${selectFee}, ${selectSplit}, status, created_at FROM breakfast_sessions;
          DROP TABLE breakfast_sessions;
          ALTER TABLE breakfast_sessions_new RENAME TO breakfast_sessions;
        `);
      }
    }

    // 3. Add is_paid column to orders if missing
    if (tableExists('orders')) {
      const cols = getColumns('orders');
      if (!cols.includes('is_paid')) {
        db.exec('ALTER TABLE orders ADD COLUMN is_paid INTEGER NOT NULL DEFAULT 0;');
      }
    }

    // 4. Add menu_item_id column to order_items if missing
    if (tableExists('order_items')) {
      const cols = getColumns('order_items');
      if (!cols.includes('menu_item_id')) {
        db.exec('ALTER TABLE order_items ADD COLUMN menu_item_id INTEGER;');
      }
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    console.error('Migration error:', err);
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

export function initDatabase() {
  migrateExistingDatabase();
  const schemaPath = path.join(__dirname, 'migrations', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);
  db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('month_start_day', '26')").run();
  seedRestaurants();
  seedInitialData();
}

export function seedRestaurants() {
  const count = db.prepare('SELECT COUNT(*) as count FROM restaurants').get().count;
  if (count > 0) {
    return;
  }

  const insertRestaurant = db.prepare(
    'INSERT INTO restaurants (name, phone, default_delivery_fee, notes) VALUES (?, ?, ?, ?)'
  );
  const insertMenuItem = db.prepare(
    'INSERT INTO menu_items (restaurant_id, name, price, category) VALUES (?, ?, ?, ?)'
  );

  const demoRestaurants = [
    {
      name: 'El Tahrir / Neama',
      phone: '02-33020111',
      delivery: 20,
      notes: 'Classic Egyptian Foul & Taameya plates',
      items: [
        ['Foul', 30, 'Plates'],
        ['Taameya', 5, 'Sides'],
        ['Eggs', 25, 'Plates'],
        ['French Fries', 20, 'Sides'],
        ['Cheese', 20, 'Plates'],
        ['Baba Ghanoush', 25, 'Plates'],
        ['Pickles', 10, 'Sides'],
        ['Bread', 5, 'Sides'],
      ],
    },
    {
      name: 'Gad',
      phone: '16777',
      delivery: 25,
      notes: 'Fast delivery sandwiches & breakfast boxes',
      items: [
        ['Foul Sandwich', 20, 'Sandwiches'],
        ['Taameya Sandwich', 18, 'Sandwiches'],
        ['Foul Plate', 30, 'Plates'],
        ['Taameya (5 pcs)', 15, 'Sides'],
        ['Eggs & Pastrami Sandwich', 35, 'Sandwiches'],
        ['French Fries Box', 25, 'Sides'],
        ['Cheese with Tomatoes', 22, 'Plates'],
        ['Pickles', 10, 'Sides'],
        ['Tea', 15, 'Drinks'],
      ],
    },
    {
      name: 'Kazoza',
      phone: '19555',
      delivery: 30,
      notes: 'Specialty sandwiches & warm Baladi bread',
      items: [
        ['Foul & Tahini Sandwich', 28, 'Sandwiches'],
        ['Stuffed Taameya Sandwich', 30, 'Sandwiches'],
        ['Shakshouka Sandwich', 32, 'Sandwiches'],
        ['Fries & Cheese Sandwich', 35, 'Sandwiches'],
        ['Halawa & Cream Sandwich', 25, 'Sandwiches'],
        ['Mint Tea', 15, 'Drinks'],
        ['Pepsi', 20, 'Drinks'],
      ],
    },
  ];

  const tx = db.transaction(() => {
    for (const r of demoRestaurants) {
      const res = insertRestaurant.run(r.name, r.phone, r.delivery, r.notes);
      for (const [itemName, price, category] of r.items) {
        insertMenuItem.run(res.lastInsertRowid, itemName, price, category);
      }
    }
  });
  tx();
  console.log('Seeded default breakfast restaurants and menus.');
}

export function seedInitialData() {
  const memberCount = db.prepare('SELECT COUNT(*) as count FROM members').get().count;
  if (memberCount > 0) {
    return;
  }

  const insertMember = db.prepare('INSERT INTO members (name, email, payment_info) VALUES (?, ?, ?)');
  const defaultMembers = [
    ['Omar', 'omar@gmail.com', 'InstaPay: @omar'],
    ['Youssef', 'youssef@gmail.com', ''],
    ['Nour', 'nour@gmail.com', ''],
    ['Mariam', 'mariam@gmail.com', ''],
    ['Karim', 'karim@gmail.com', ''],
    ['Salma', 'salma@gmail.com', ''],
  ];
  for (const [name, email, paymentInfo] of defaultMembers) {
    insertMember.run(name, email, paymentInfo);
  }

  const omar = db.prepare('SELECT id FROM members WHERE name = ?').get('Omar');
  const nour = db.prepare('SELECT id FROM members WHERE name = ?').get('Nour');
  const youssef = db.prepare('SELECT id FROM members WHERE name = ?').get('Youssef');
  const neama = db.prepare('SELECT id FROM restaurants WHERE name = ?').get('El Tahrir / Neama');

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const insertSession = db.prepare(
    'INSERT INTO breakfast_sessions (session_date, leader_id, restaurant_id, delivery_fee, status) VALUES (?, ?, ?, ?, ?)'
  );
  const prevSessionResult = insertSession.run(yesterdayStr, omar.id, neama?.id || null, 20, 'completed');
  const prevSessionId = prevSessionResult.lastInsertRowid;

  const insertOrder = db.prepare(
    'INSERT INTO orders (session_id, member_id, comment, total_price, is_paid) VALUES (?, ?, ?, ?, ?)'
  );
  const insertItem = db.prepare(
    'INSERT INTO order_items (order_id, item_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)'
  );

  const prevOrder1 = insertOrder.run(prevSessionId, omar.id, 'Spicy please', 85, 1);
  insertItem.run(prevOrder1.lastInsertRowid, 'Foul', 2, 30, 60);
  insertItem.run(prevOrder1.lastInsertRowid, 'Taameya', 5, 5, 25);

  const prevOrder2 = insertOrder.run(prevSessionId, nour.id, '', 60, 1);
  insertItem.run(prevOrder2.lastInsertRowid, 'Eggs', 2, 25, 50);
  insertItem.run(prevOrder2.lastInsertRowid, 'Pickles', 1, 10, 10);

  const todayStr = new Date().toISOString().split('T')[0];
  const todaySessionResult = insertSession.run(todayStr, omar.id, neama?.id || null, 20, 'active');
  const todaySessionId = todaySessionResult.lastInsertRowid;

  const omarOrder = insertOrder.run(todaySessionId, omar.id, 'Extra tahini, please.', 110, 1);
  insertItem.run(omarOrder.lastInsertRowid, 'Foul', 2, 30, 60);
  insertItem.run(omarOrder.lastInsertRowid, 'Taameya', 5, 5, 25);
  insertItem.run(omarOrder.lastInsertRowid, 'Eggs', 1, 25, 25);

  const nourOrder = insertOrder.run(todaySessionId, nour.id, 'Bread warm please', 90, 0);
  insertItem.run(nourOrder.lastInsertRowid, 'Foul', 1, 30, 30);
  insertItem.run(nourOrder.lastInsertRowid, 'French Fries', 2, 20, 40);
  insertItem.run(nourOrder.lastInsertRowid, 'Cheese', 1, 20, 20);

  const youssefOrder = insertOrder.run(todaySessionId, youssef.id, 'Extra bread', 285, 0);
  insertItem.run(youssefOrder.lastInsertRowid, 'Taameya', 10, 5, 50);
  insertItem.run(youssefOrder.lastInsertRowid, 'Foul', 4, 30, 120);
  insertItem.run(youssefOrder.lastInsertRowid, 'Eggs', 3, 25, 75);
  insertItem.run(youssefOrder.lastInsertRowid, 'Cheese', 2, 20, 40);

  console.log('Database initialized and seeded with demo breakfast data.');
}
