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

// Attempt to load better-sqlite3 first (as specified in tech stack).
// If running on a Node version with native ABI mismatch (e.g. Node 24 without C++ toolset),
// seamlessly fall back to Node's built-in node:sqlite (DatabaseSync) engine.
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

export function initDatabase() {
  const schemaPath = path.join(__dirname, 'migrations', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);
  seedInitialData();
}

export function seedInitialData() {
  const memberCount = db.prepare('SELECT COUNT(*) as count FROM members').get().count;
  if (memberCount > 0) {
    return; // Already seeded
  }

  const insertMember = db.prepare('INSERT INTO members (name) VALUES (?)');
  const defaultMembers = ['Omar', 'Youssef', 'Nour', 'Mariam', 'Karim', 'Salma'];
  for (const name of defaultMembers) {
    insertMember.run(name);
  }

  // Get member IDs
  const omar = db.prepare('SELECT id FROM members WHERE name = ?').get('Omar');
  const nour = db.prepare('SELECT id FROM members WHERE name = ?').get('Nour');
  const youssef = db.prepare('SELECT id FROM members WHERE name = ?').get('Youssef');

  // Insert previous completed session (yesterday)
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const insertSession = db.prepare(
    'INSERT INTO breakfast_sessions (session_date, status) VALUES (?, ?)'
  );
  const prevSessionResult = insertSession.run(yesterdayStr, 'completed');
  const prevSessionId = prevSessionResult.lastInsertRowid;

  // Insert orders for previous session
  const insertOrder = db.prepare(
    'INSERT INTO orders (session_id, member_id, comment, total_price) VALUES (?, ?, ?, ?)'
  );
  const insertItem = db.prepare(
    'INSERT INTO order_items (order_id, item_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)'
  );

  const prevOrder1 = insertOrder.run(prevSessionId, omar.id, 'Spicy please', 85);
  insertItem.run(prevOrder1.lastInsertRowid, 'Foul', 2, 30, 60);
  insertItem.run(prevOrder1.lastInsertRowid, 'Taameya', 5, 5, 25);

  const prevOrder2 = insertOrder.run(prevSessionId, nour.id, '', 60);
  insertItem.run(prevOrder2.lastInsertRowid, 'Eggs', 2, 25, 50);
  insertItem.run(prevOrder2.lastInsertRowid, 'Pickles', 1, 10, 10);

  // Insert today's active session
  const todayStr = new Date().toISOString().split('T')[0];
  const todaySessionResult = insertSession.run(todayStr, 'active');
  const todaySessionId = todaySessionResult.lastInsertRowid;

  // Seed sample orders for today matching the example
  // Omar: Foul 2x30=60, Taameya 5x5=25, Eggs 1x25=25 -> Total 110. Comment: Extra tahini, please.
  const omarOrder = insertOrder.run(todaySessionId, omar.id, 'Extra tahini, please.', 110);
  insertItem.run(omarOrder.lastInsertRowid, 'Foul', 2, 30, 60);
  insertItem.run(omarOrder.lastInsertRowid, 'Taameya', 5, 5, 25);
  insertItem.run(omarOrder.lastInsertRowid, 'Eggs', 1, 25, 25);

  // Nour: Foul 1x30=30, French Fries 2x20=40, Cheese 1x20=20 -> Total 90. Comment: Bread warm please
  const nourOrder = insertOrder.run(todaySessionId, nour.id, 'Bread warm please', 90);
  insertItem.run(nourOrder.lastInsertRowid, 'Foul', 1, 30, 30);
  insertItem.run(nourOrder.lastInsertRowid, 'French Fries', 2, 20, 40);
  insertItem.run(nourOrder.lastInsertRowid, 'Cheese', 1, 20, 20);

  // Youssef: Taameya 10x5=50, Foul 4x30=120, Eggs 3x25=75, Cheese 2x20=40 -> Total 285. Comment: Extra bread
  const youssefOrder = insertOrder.run(todaySessionId, youssef.id, 'Extra bread', 285);
  insertItem.run(youssefOrder.lastInsertRowid, 'Taameya', 10, 5, 50);
  insertItem.run(youssefOrder.lastInsertRowid, 'Foul', 4, 30, 120);
  insertItem.run(youssefOrder.lastInsertRowid, 'Eggs', 3, 25, 75);
  insertItem.run(youssefOrder.lastInsertRowid, 'Cheese', 2, 20, 40);

  console.log('Database initialized and seeded with demo breakfast data.');
}
