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
      let resolvedMenuItemId = null;
      let name = (item.item_name || '').trim();
      let price = item.unit_price !== undefined ? parseFloat(item.unit_price) : NaN;

      if (item.menu_item_id) {
        const menuItem = db
          .prepare('SELECT id, name, price FROM menu_items WHERE id = ?')
          .get(item.menu_item_id);
        if (menuItem) {
          resolvedMenuItemId = menuItem.id;
          if (!name) name = menuItem.name;
          if (isNaN(price)) price = menuItem.price;
        }
      }

      if (!name) {
        throw new AppError('Food item name cannot be empty');
      }

      const qty = parseInt(item.quantity, 10);
      if (isNaN(qty) || qty <= 0) {
        throw new AppError(`Quantity for "${name}" must be a positive integer`);
      }

      if (isNaN(price) || price < 0) {
        throw new AppError(`Unit price for "${name}" must be a non-negative number`);
      }

      const itemTotal = Number((qty * price).toFixed(2));
      calculatedTotal += itemTotal;

      validatedItems.push({
        menu_item_id: resolvedMenuItemId,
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

  ensureSessionEditable(status) {
    if (status === 'voting') {
      throw new AppError(
        'Restaurant voting is still in progress. Cast your vote and wait for the Round Leader to open ordering!'
      );
    }
    if (status === 'locked') {
      throw new AppError(
        'Ordering is currently locked by the Round Leader while placing the restaurant order.'
      );
    }
    if (status === 'completed') {
      throw new AppError('Cannot modify orders in a completed session. Completed sessions are read-only.');
    }
  },

  assertOrderModifyPermission(session, orderMemberId, actingUserId) {
    if (!actingUserId) return;
    if (orderMemberId === actingUserId) return;
    if (!session.leader_id || session.leader_id === actingUserId) return;

    throw new AppError(
      'You can only modify your own breakfast order unless you are the Round Leader.',
      403
    );
  },

  getOrderById(id) {
    const order = db
      .prepare(`
        SELECT 
          o.id,
          o.session_id,
          o.member_id,
          m.name as member_name,
          m.avatar_url as member_avatar_url,
          o.comment,
          o.total_price,
          o.is_paid,
          o.created_at,
          s.session_date,
          s.status as session_status
        FROM orders o
        JOIN members m ON o.member_id = m.id
        JOIN breakfast_sessions s ON o.session_id = s.id
        WHERE o.id = ?
      `)
      .get(id);

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    const items = db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
      .all(id);
    return { ...order, is_paid: Boolean(order.is_paid), items };
  },

  getLastOrderForMember(memberId, restaurantId = null, excludeSessionId = null) {
    if (!memberId) {
      throw new AppError('Member ID is required');
    }

    let orderRow = null;
    if (restaurantId) {
      orderRow = db
        .prepare(`
          SELECT o.id, o.comment, o.session_id, s.restaurant_id, r.name as restaurant_name
          FROM orders o
          JOIN breakfast_sessions s ON o.session_id = s.id
          LEFT JOIN restaurants r ON s.restaurant_id = r.id
          WHERE o.member_id = ? AND s.restaurant_id = ? AND (? IS NULL OR o.session_id != ?)
          ORDER BY o.id DESC
          LIMIT 1
        `)
        .get(memberId, restaurantId, excludeSessionId, excludeSessionId);
    }

    const matchedRestaurant = Boolean(orderRow);
    if (!orderRow) {
      orderRow = db
        .prepare(`
          SELECT o.id, o.comment, o.session_id, s.restaurant_id, r.name as restaurant_name
          FROM orders o
          JOIN breakfast_sessions s ON o.session_id = s.id
          LEFT JOIN restaurants r ON s.restaurant_id = r.id
          WHERE o.member_id = ? AND (? IS NULL OR o.session_id != ?)
          ORDER BY o.id DESC
          LIMIT 1
        `)
        .get(memberId, excludeSessionId, excludeSessionId);
    }

    if (!orderRow) {
      return null;
    }

    const items = db
      .prepare(
        'SELECT menu_item_id, item_name, quantity, unit_price FROM order_items WHERE order_id = ? ORDER BY id ASC'
      )
      .all(orderRow.id);

    return {
      order_id: orderRow.id,
      comment: orderRow.comment || '',
      restaurant_name: orderRow.restaurant_name || null,
      matched_restaurant: matchedRestaurant,
      items,
    };
  },

  createOrder({ session_id, member_id, comment, items, actingUserId = null }) {
    if (!session_id) {
      throw new AppError('Session ID is required');
    }
    if (!member_id) {
      throw new AppError('Member ID is required');
    }

    const session = db
      .prepare('SELECT * FROM breakfast_sessions WHERE id = ?')
      .get(session_id);
    if (!session) {
      throw new AppError('Breakfast session not found', 404);
    }
    this.ensureSessionEditable(session.status);

    if (
      actingUserId &&
      Number(member_id) !== actingUserId &&
      session.leader_id &&
      session.leader_id !== actingUserId
    ) {
      throw new AppError(
        'Only the Round Leader can submit an order on behalf of another friend.',
        403
      );
    }

    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(member_id);
    if (!member) {
      throw new AppError('Member not found', 404);
    }

    const existingOrder = db
      .prepare('SELECT id FROM orders WHERE session_id = ? AND member_id = ?')
      .get(session_id, member_id);
    if (existingOrder) {
      throw new AppError(
        `${member.name} already has an order in this breakfast session. You can edit their existing order instead.`
      );
    }

    const { validatedItems, calculatedTotal } = this.validateAndCalculateItems(items);
    const safeComment = (comment || '').trim();

    const insertTransaction = db.transaction(() => {
      const orderResult = db
        .prepare(
          'INSERT INTO orders (session_id, member_id, comment, total_price) VALUES (?, ?, ?, ?)'
        )
        .run(session_id, member_id, safeComment, calculatedTotal);
      const orderId = orderResult.lastInsertRowid;

      const itemStmt = db.prepare(
        'INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const it of validatedItems) {
        itemStmt.run(
          orderId,
          it.menu_item_id,
          it.item_name,
          it.quantity,
          it.unit_price,
          it.total_price
        );
      }

      return orderId;
    });

    const orderId = insertTransaction();
    return this.getOrderById(orderId);
  },

  updateOrder(orderId, { comment, items, actingUserId = null }) {
    const existing = db
      .prepare(`
        SELECT o.*, s.status as session_status, s.leader_id 
        FROM orders o 
        JOIN breakfast_sessions s ON o.session_id = s.id 
        WHERE o.id = ?
      `)
      .get(orderId);

    if (!existing) {
      throw new AppError('Order not found', 404);
    }
    this.ensureSessionEditable(existing.session_status);
    this.assertOrderModifyPermission(existing, existing.member_id, actingUserId);

    const { validatedItems, calculatedTotal } = this.validateAndCalculateItems(items);
    const safeComment = (comment || '').trim();

    const updateTransaction = db.transaction(() => {
      db.prepare('UPDATE orders SET comment = ?, total_price = ? WHERE id = ?').run(
        safeComment,
        calculatedTotal,
        orderId
      );

      db.prepare('DELETE FROM order_items WHERE order_id = ?').run(orderId);

      const itemStmt = db.prepare(
        'INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?, ?)'
      );
      for (const it of validatedItems) {
        itemStmt.run(
          orderId,
          it.menu_item_id,
          it.item_name,
          it.quantity,
          it.unit_price,
          it.total_price
        );
      }
    });

    updateTransaction();
    return this.getOrderById(orderId);
  },

  updatePaymentStatus(orderId, isPaid, actingUserId = null) {
    const existing = db
      .prepare(`
        SELECT o.*, s.status as session_status, s.leader_id, m.name as leader_name
        FROM orders o 
        JOIN breakfast_sessions s ON o.session_id = s.id 
        LEFT JOIN members m ON s.leader_id = m.id
        WHERE o.id = ?
      `)
      .get(orderId);

    if (!existing) {
      throw new AppError('Order not found', 404);
    }
    if (existing.session_status === 'completed') {
      throw new AppError('Completed sessions are read-only.');
    }
    if (existing.leader_id && actingUserId && existing.leader_id !== actingUserId) {
      throw new AppError(
        `Only the Round Leader (${existing.leader_name || 'Lead'}) can update payment status.`,
        403
      );
    }

    const flag = isPaid ? 1 : 0;
    db.prepare('UPDATE orders SET is_paid = ? WHERE id = ?').run(flag, orderId);
    return this.getOrderById(orderId);
  },

  deleteOrder(orderId, actingUserId = null) {
    const existing = db
      .prepare(`
        SELECT o.*, s.status as session_status, s.leader_id
        FROM orders o 
        JOIN breakfast_sessions s ON o.session_id = s.id 
        WHERE o.id = ?
      `)
      .get(orderId);

    if (!existing) {
      throw new AppError('Order not found', 404);
    }
    this.ensureSessionEditable(existing.session_status);
    this.assertOrderModifyPermission(existing, existing.member_id, actingUserId);

    db.prepare('DELETE FROM orders WHERE id = ?').run(orderId);
    return {
      success: true,
      session_id: existing.session_id,
      message: 'Order deleted successfully',
    };
  },
};
