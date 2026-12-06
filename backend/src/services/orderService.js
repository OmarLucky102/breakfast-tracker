import { db } from '../database/db.js';
import { AppError } from '../utils/errors.js';

export const orderService = {
  validateAndCalculateItems(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError('An order must contain at least one food item');
    }

    let calculatedTotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const name = (item.item_name || '').trim();
      if (!name) {
        throw new AppError('Food item name cannot be empty');
      }

      const qty = parseInt(item.quantity, 10);
      if (isNaN(qty) || qty <= 0) {
        throw new AppError(`Quantity for "${name}" must be a positive integer`);
      }

      const price = parseFloat(item.unit_price);
      if (isNaN(price) || price < 0) {
        throw new AppError(`Unit price for "${name}" must be a non-negative number`);
      }

      const itemTotal = Number((qty * price).toFixed(2));
      calculatedTotal += itemTotal;

      validatedItems.push({
        item_name: name,
        quantity: qty,
        unit_price: Number(price.toFixed(2)),
        total_price: itemTotal,
      });
    }

    return {
      validatedItems,
      calculatedTotal: Number(calculatedTotal.toFixed(2)),
    };
  },

  getOrderById(id) {
    const order = db.prepare(`
      SELECT 
        o.id,
        o.session_id,
        o.member_id,
        m.name as member_name,
        o.comment,
        o.total_price,
        o.created_at,
        s.session_date,
        s.status as session_status
      FROM orders o
      JOIN members m ON o.member_id = m.id
      JOIN breakfast_sessions s ON o.session_id = s.id
      WHERE o.id = ?
    `).get(id);

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').all(id);
    return { ...order, items };
  },

  createOrder({ session_id, member_id, comment, items }) {
    if (!session_id) {
      throw new AppError('Session ID is required');
    }
    if (!member_id) {
      throw new AppError('Member ID is required');
    }

    // Check session exists and is active (Rule 7 & 8)
    const session = db.prepare('SELECT * FROM breakfast_sessions WHERE id = ?').get(session_id);
    if (!session) {
      throw new AppError('Breakfast session not found', 404);
    }
    if (session.status === 'completed') {
      throw new AppError('Cannot add orders to a completed session. Completed sessions are read-only.');
    }

    // Check member exists
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(member_id);
    if (!member) {
      throw new AppError('Member not found', 404);
    }

    // Rule 1: Each member can have only one order per breakfast session
    const existingOrder = db.prepare('SELECT id FROM orders WHERE session_id = ? AND member_id = ?').get(session_id, member_id);
    if (existingOrder) {
      throw new AppError(`${member.name} already has an order in this breakfast session. You can edit their existing order instead.`);
    }

    // Validate and calculate items authoritatively
    const { validatedItems, calculatedTotal } = this.validateAndCalculateItems(items);

    const safeComment = (comment || '').trim();

    // Use transaction for consistency
    const insertTransaction = db.transaction(() => {
      const orderStmt = db.prepare(
        'INSERT INTO orders (session_id, member_id, comment, total_price) VALUES (?, ?, ?, ?)'
      );
      const orderResult = orderStmt.run(session_id, member_id, safeComment, calculatedTotal);
      const orderId = orderResult.lastInsertRowid;

      const itemStmt = db.prepare(
        'INSERT INTO order_items (order_id, item_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)'
      );
      for (const it of validatedItems) {
        itemStmt.run(orderId, it.item_name, it.quantity, it.unit_price, it.total_price);
      }

      return orderId;
    });

    const orderId = insertTransaction();
    return this.getOrderById(orderId);
  },

  updateOrder(orderId, { comment, items }) {
    const existing = db.prepare(`
      SELECT o.*, s.status as session_status 
      FROM orders o 
      JOIN breakfast_sessions s ON o.session_id = s.id 
      WHERE o.id = ?
    `).get(orderId);

    if (!existing) {
      throw new AppError('Order not found', 404);
    }

    if (existing.session_status === 'completed') {
      throw new AppError('Cannot edit an order in a completed session. Completed sessions are read-only.');
    }

    const { validatedItems, calculatedTotal } = this.validateAndCalculateItems(items);
    const safeComment = (comment || '').trim();

    const updateTransaction = db.transaction(() => {
      db.prepare('UPDATE orders SET comment = ?, total_price = ? WHERE id = ?').run(
        safeComment,
        calculatedTotal,
        orderId
      );

      // Replace items
      db.prepare('DELETE FROM order_items WHERE order_id = ?').run(orderId);

      const itemStmt = db.prepare(
        'INSERT INTO order_items (order_id, item_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)'
      );
      for (const it of validatedItems) {
        itemStmt.run(orderId, it.item_name, it.quantity, it.unit_price, it.total_price);
      }
    });

    updateTransaction();
    return this.getOrderById(orderId);
  },

  deleteOrder(orderId) {
    const existing = db.prepare(`
      SELECT o.*, s.status as session_status 
      FROM orders o 
      JOIN breakfast_sessions s ON o.session_id = s.id 
      WHERE o.id = ?
    `).get(orderId);

    if (!existing) {
      throw new AppError('Order not found', 404);
    }

    if (existing.session_status === 'completed') {
      throw new AppError('Cannot delete an order in a completed session. Completed sessions are read-only.');
    }

    db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
    return { success: true, message: 'Order deleted successfully' };
  }
};
