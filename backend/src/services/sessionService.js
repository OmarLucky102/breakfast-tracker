import { db } from "../database/db.js";
import { AppError } from "../utils/errors.js";

export const sessionService = {
  getAllSessions() {
    const stmt = db.prepare(`
      SELECT 
        s.id,
        s.session_date,
        s.status,
        s.created_at,
        COUNT(DISTINCT o.id) as orders_count,
        COUNT(DISTINCT o.member_id) as members_count,
        COALESCE(SUM(o.total_price), 0) as total_expenses,
        COALESCE(SUM(oi.quantity), 0) as total_items_count
      FROM breakfast_sessions s
      LEFT JOIN orders o ON s.id = o.session_id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      GROUP BY s.id
      ORDER BY s.session_date DESC, s.id DESC
    `);
    return stmt.all();
  },

  getCurrentOrTodaySession() {
    // First look for any active session
    let session = db
      .prepare(
        `
      SELECT * FROM breakfast_sessions 
      WHERE status = 'active' 
      ORDER BY session_date DESC, id DESC 
      LIMIT 1
    `,
      )
      .get();

    // If none exists, look for today's session (even if completed) or create an active one for today
    if (!session) {
      const todayStr = new Date().toISOString().split("T")[0];
      session = db
        .prepare(
          `
        SELECT * FROM breakfast_sessions 
        WHERE session_date = ? 
        ORDER BY id DESC 
        LIMIT 1
      `,
        )
        .get(todayStr);

      if (!session) {
        // Auto-create today's active session
        const stmt = db.prepare(
          "INSERT INTO breakfast_sessions (session_date, status) VALUES (?, ?)",
        );
        const result = stmt.run(todayStr, "active");
        session = db
          .prepare("SELECT * FROM breakfast_sessions WHERE id = ?")
          .get(result.lastInsertRowid);
      }
    }

    return session;
  },

  getSessionById(id) {
    const session = db
      .prepare("SELECT * FROM breakfast_sessions WHERE id = ?")
      .get(id);
    if (!session) {
      throw new AppError("Breakfast session not found", 404);
    }
    return session;
  },

  createSession(sessionDate) {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const targetDate = sessionDate
      ? sessionDate.trim()
      : new Date().toISOString().split("T")[0];
    if (!datePattern.test(targetDate)) {
      throw new AppError("Invalid date format. Expected YYYY-MM-DD");
    }

    // Check if an active session already exists for this date
    const existing = db
      .prepare(
        'SELECT id, status FROM breakfast_sessions WHERE session_date = ? AND status = "active"',
      )
      .get(targetDate);
    if (existing) {
      return this.getSessionById(existing.id);
    }

    const stmt = db.prepare(
      "INSERT INTO breakfast_sessions (session_date, status) VALUES (?, ?)",
    );
    const result = stmt.run(targetDate, "active");
    return this.getSessionById(result.lastInsertRowid);
  },

  updateSessionStatus(id, status) {
    if (!["active", "completed"].includes(status)) {
      throw new AppError("Invalid status. Allowed values: active, completed");
    }
    const stmt = db.prepare(
      "UPDATE breakfast_sessions SET status = ? WHERE id = ?",
    );
    const result = stmt.run(status, id);
    if (result.changes === 0) {
      throw new AppError("Breakfast session not found", 404);
    }
    return this.getSessionById(id);
  },

  getSessionOverview(sessionId) {
    const session = this.getSessionById(sessionId);

    // Get all orders for this session with member details
    const ordersStmt = db.prepare(`
      SELECT 
        o.id as order_id,
        o.session_id,
        o.member_id,
        m.name as member_name,
        o.comment,
        o.total_price,
        o.created_at
      FROM orders o
      JOIN members m ON o.member_id = m.id
      WHERE o.session_id = ?
      ORDER BY m.name ASC
    `);
    const orders = ordersStmt.all(sessionId);

    // Get order items for each order
    const itemsStmt = db.prepare(`
      SELECT id, order_id, item_name, quantity, unit_price, total_price
      FROM order_items
      WHERE order_id = ?
      ORDER BY id ASC
    `);

    let totalGroupExpenses = 0;
    let totalItemsCount = 0;
    const individualExpenses = [];

    const enrichedOrders = orders.map((order) => {
      const items = itemsStmt.all(order.order_id);
      totalGroupExpenses += order.total_price;
      const orderItemCount = items.reduce((sum, it) => sum + it.quantity, 0);
      totalItemsCount += orderItemCount;

      individualExpenses.push({
        member_id: order.member_id,
        member_name: order.member_name,
        total_price: order.total_price,
        items_count: orderItemCount,
      });

      return {
        ...order,
        items,
      };
    });

    // Consolidated shopping list: group identical items (case-insensitive) and sum their quantities
    const consolidatedStmt = db.prepare(`
      SELECT 
        LOWER(TRIM(oi.item_name)) as normalized_name,
        oi.item_name as item_name,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.total_price) as total_cost,
        AVG(oi.unit_price) as avg_unit_price
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.session_id = ?
      GROUP BY LOWER(TRIM(oi.item_name))
      ORDER BY total_quantity DESC, item_name ASC
    `);
    const consolidatedItems = consolidatedStmt.all(sessionId);

    return {
      session,
      orders: enrichedOrders,
      consolidated_list: consolidatedItems,
      summary: {
        members_ordered_count: orders.length,
        total_items_count: totalItemsCount,
        total_group_expenses: Number(totalGroupExpenses.toFixed(2)),
        individual_expenses: individualExpenses,
      },
    };
  },
};
