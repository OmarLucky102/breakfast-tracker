import { db } from '../database/db.js';
import { AppError } from '../utils/errors.js';

export const sessionService = {
  getAllSessions() {
    const stmt = db.prepare(`
      SELECT 
        s.id,
        s.session_date,
        s.leader_id,
        m.name as leader_name,
        m.avatar_url as leader_avatar_url,
        s.restaurant_id,
        r.name as restaurant_name,
        r.phone as restaurant_phone,
        s.delivery_fee,
        s.status,
        s.created_at,
        COUNT(DISTINCT o.id) as orders_count,
        COUNT(DISTINCT o.member_id) as members_count,
        COALESCE(SUM(CASE WHEN o.is_paid = 1 THEN 1 ELSE 0 END), 0) as paid_count,
        COALESCE(SUM(o.total_price), 0) as food_expenses,
        COALESCE(SUM(oi.quantity), 0) as total_items_count
      FROM breakfast_sessions s
      LEFT JOIN members m ON s.leader_id = m.id
      LEFT JOIN restaurants r ON s.restaurant_id = r.id
      LEFT JOIN orders o ON s.id = o.session_id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      GROUP BY s.id
      ORDER BY s.session_date DESC, s.id DESC
    `);

    return stmt.all().map((s) => {
      // Because of LEFT JOIN order_items, orders_count is distinct orders while SUM(o.total_price) could multiply if summed directly across items!
      // Let's fetch exact food_expenses & paid_count per session cleanly via subqueries or separate helper.
      const stats = db
        .prepare(`
          SELECT 
            COUNT(*) as orders_count,
            COALESCE(SUM(total_price), 0) as food_expenses,
            COALESCE(SUM(CASE WHEN is_paid = 1 THEN 1 ELSE 0 END), 0) as paid_count
          FROM orders
          WHERE session_id = ?
        `)
        .get(s.id);

      const delivery = stats.orders_count > 0 ? Number(s.delivery_fee || 0) : 0;
      const totalExpenses = Number((Number(stats.food_expenses) + delivery).toFixed(2));

      return {
        ...s,
        orders_count: stats.orders_count,
        members_count: stats.orders_count,
        paid_count: stats.paid_count,
        food_expenses: Number(Number(stats.food_expenses).toFixed(2)),
        total_expenses: totalExpenses,
      };
    });
  },

  getSessionById(id) {
    const session = db
      .prepare(`
        SELECT 
          s.*,
          m.name as leader_name,
          m.email as leader_email,
          m.avatar_url as leader_avatar_url,
          r.name as restaurant_name,
          r.phone as restaurant_phone,
          r.notes as restaurant_notes
        FROM breakfast_sessions s
        LEFT JOIN members m ON s.leader_id = m.id
        LEFT JOIN restaurants r ON s.restaurant_id = r.id
        WHERE s.id = ?
      `)
      .get(id);

    if (!session) {
      throw new AppError('Breakfast session not found', 404);
    }
    return session;
  },

  getCurrentOrTodaySession() {
    // Prefer any ongoing round (active or locked)
    let sessionRow = db
      .prepare(`
        SELECT id FROM breakfast_sessions 
        WHERE status IN ('active', 'locked') 
        ORDER BY session_date DESC, id DESC 
        LIMIT 1
      `)
      .get();

    if (!sessionRow) {
      const todayStr = new Date().toISOString().split('T')[0];
      sessionRow = db
        .prepare(`
          SELECT id FROM breakfast_sessions 
          WHERE session_date = ? 
          ORDER BY id DESC 
          LIMIT 1
        `)
        .get(todayStr);

      if (!sessionRow) {
        const result = db
          .prepare('INSERT INTO breakfast_sessions (session_date, status) VALUES (?, ?)')
          .run(todayStr, 'active');
        sessionRow = { id: result.lastInsertRowid };
      }
    }

    return this.getSessionById(sessionRow.id);
  },

  createSession({ session_date, leader_id, restaurant_id, delivery_fee }) {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const targetDate = session_date
      ? session_date.trim()
      : new Date().toISOString().split('T')[0];

    if (!datePattern.test(targetDate)) {
      throw new AppError('Invalid date format. Expected YYYY-MM-DD');
    }

    let resolvedFee = delivery_fee !== undefined ? parseFloat(delivery_fee) : 0;
    if (isNaN(resolvedFee) || resolvedFee < 0) {
      throw new AppError('Delivery fee must be a non-negative number');
    }

    if (restaurant_id) {
      const restaurant = db
        .prepare('SELECT id, default_delivery_fee FROM restaurants WHERE id = ?')
        .get(restaurant_id);
      if (!restaurant) {
        throw new AppError('Selected restaurant not found', 404);
      }
      if (delivery_fee === undefined || delivery_fee === null || delivery_fee === '') {
        resolvedFee = Number(restaurant.default_delivery_fee || 0);
      }
    }

    if (leader_id) {
      const leader = db.prepare('SELECT id FROM members WHERE id = ?').get(leader_id);
      if (!leader) {
        throw new AppError('Leader member not found', 404);
      }
    }

    // If an active empty session for this date has no restaurant and 0 orders, upgrade it cleanly
    const blankActive = db
      .prepare(`
        SELECT s.id FROM breakfast_sessions s
        LEFT JOIN orders o ON s.id = o.session_id
        WHERE s.session_date = ? AND s.status = 'active' AND s.restaurant_id IS NULL
        GROUP BY s.id
        HAVING COUNT(o.id) = 0
      `)
      .get(targetDate);

    if (blankActive && (restaurant_id || leader_id)) {
      db.prepare(`
        UPDATE breakfast_sessions 
        SET leader_id = COALESCE(?, leader_id), 
            restaurant_id = COALESCE(?, restaurant_id), 
            delivery_fee = ?
        WHERE id = ?
      `).run(leader_id || null, restaurant_id || null, Number(resolvedFee.toFixed(2)), blankActive.id);
      return this.getSessionById(blankActive.id);
    }

    const result = db
      .prepare(`
        INSERT INTO breakfast_sessions (session_date, leader_id, restaurant_id, delivery_fee, status)
        VALUES (?, ?, ?, ?, 'active')
      `)
      .run(
        targetDate,
        leader_id || null,
        restaurant_id || null,
        Number(resolvedFee.toFixed(2))
      );

    return this.getSessionById(result.lastInsertRowid);
  },

  updateRoundDetails(id, { restaurant_id, leader_id, delivery_fee }) {
    const existing = this.getSessionById(id);
    if (existing.status === 'completed') {
      throw new AppError('Completed sessions are read-only.');
    }

    let nextRestaurantId = existing.restaurant_id;
    let nextFee = Number(existing.delivery_fee || 0);
    let nextLeaderId = existing.leader_id;

    if (restaurant_id !== undefined) {
      if (restaurant_id === null || restaurant_id === '') {
        nextRestaurantId = null;
      } else {
        const restaurant = db
          .prepare('SELECT id, default_delivery_fee FROM restaurants WHERE id = ?')
          .get(restaurant_id);
        if (!restaurant) {
          throw new AppError('Restaurant not found', 404);
        }
        nextRestaurantId = restaurant.id;
        if (delivery_fee === undefined) {
          nextFee = Number(restaurant.default_delivery_fee || 0);
        }
      }
    }

    if (delivery_fee !== undefined && delivery_fee !== '') {
      const parsed = parseFloat(delivery_fee);
      if (isNaN(parsed) || parsed < 0) {
        throw new AppError('Delivery fee must be a non-negative number');
      }
      nextFee = Number(parsed.toFixed(2));
    }

    if (leader_id !== undefined) {
      if (leader_id) {
        const member = db.prepare('SELECT id FROM members WHERE id = ?').get(leader_id);
        if (!member) {
          throw new AppError('Leader member not found', 404);
        }
        nextLeaderId = member.id;
      } else {
        nextLeaderId = null;
      }
    }

    db.prepare(`
      UPDATE breakfast_sessions
      SET restaurant_id = ?, leader_id = ?, delivery_fee = ?
      WHERE id = ?
    `).run(nextRestaurantId, nextLeaderId, nextFee, id);

    return this.getSessionById(id);
  },

  updateSessionStatus(id, status) {
    if (!['active', 'locked', 'completed'].includes(status)) {
      throw new AppError('Invalid status. Allowed values: active, locked, completed');
    }
    const stmt = db.prepare('UPDATE breakfast_sessions SET status = ? WHERE id = ?');
    const result = stmt.run(status, id);
    if (result.changes === 0) {
      throw new AppError('Breakfast session not found', 404);
    }
    return this.getSessionById(id);
  },

  getSessionOverview(sessionId) {
    const session = this.getSessionById(sessionId);

    const restaurantMenu = session.restaurant_id
      ? db
          .prepare(`
            SELECT * FROM menu_items
            WHERE restaurant_id = ? AND is_available = 1
            ORDER BY category ASC, name ASC
          `)
          .all(session.restaurant_id)
      : [];

    const orders = db
      .prepare(`
        SELECT 
          o.id as order_id,
          o.session_id,
          o.member_id,
          m.name as member_name,
          m.email as member_email,
          m.avatar_url as member_avatar_url,
          o.comment,
          o.total_price,
          o.is_paid,
          o.created_at
        FROM orders o
        JOIN members m ON o.member_id = m.id
        WHERE o.session_id = ?
        ORDER BY m.name ASC
      `)
      .all(sessionId);

    const itemsStmt = db.prepare(`
      SELECT id, order_id, menu_item_id, item_name, quantity, unit_price, total_price
      FROM order_items
      WHERE order_id = ?
      ORDER BY id ASC
    `);

    const membersOrderedCount = orders.length;
    const deliveryFee = membersOrderedCount > 0 ? Number(session.delivery_fee || 0) : 0;
    const deliveryShare =
      membersOrderedCount > 0 ? Number((deliveryFee / membersOrderedCount).toFixed(2)) : 0;

    let totalFoodExpenses = 0;
    let totalItemsCount = 0;
    let collectedAmount = 0;
    let paidCount = 0;
    const individualExpenses = [];

    const enrichedOrders = orders.map((order) => {
      const items = itemsStmt.all(order.order_id);
      const foodTotal = Number(order.total_price || 0);
      totalFoodExpenses += foodTotal;

      const orderItemCount = items.reduce((sum, it) => sum + it.quantity, 0);
      totalItemsCount += orderItemCount;

      const finalTotal = Number((foodTotal + deliveryShare).toFixed(2));
      const isPaid = Boolean(order.is_paid);

      if (isPaid) {
        collectedAmount += finalTotal;
        paidCount += 1;
      }

      individualExpenses.push({
        member_id: order.member_id,
        member_name: order.member_name,
        food_total: Number(foodTotal.toFixed(2)),
        delivery_share: deliveryShare,
        total_price: finalTotal,
        items_count: orderItemCount,
        is_paid: isPaid,
      });

      return {
        ...order,
        is_paid: isPaid,
        food_total: Number(foodTotal.toFixed(2)),
        delivery_share: deliveryShare,
        final_total: finalTotal,
        items,
      };
    });

    const totalGroupExpenses = Number((totalFoodExpenses + deliveryFee).toFixed(2));
    const remainingAmount = Math.max(0, Number((totalGroupExpenses - collectedAmount).toFixed(2)));

    const consolidatedItems = db
      .prepare(`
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
      `)
      .all(sessionId);

    return {
      session,
      restaurant_menu: restaurantMenu,
      orders: enrichedOrders,
      consolidated_list: consolidatedItems,
      summary: {
        members_ordered_count: membersOrderedCount,
        total_items_count: totalItemsCount,
        total_food_expenses: Number(totalFoodExpenses.toFixed(2)),
        delivery_fee: Number(session.delivery_fee || 0),
        delivery_share_per_member: deliveryShare,
        total_group_expenses: totalGroupExpenses,
        collected_amount: Number(collectedAmount.toFixed(2)),
        remaining_amount: remainingAmount,
        paid_count: paidCount,
        unpaid_count: membersOrderedCount - paidCount,
        individual_expenses: individualExpenses,
      },
    };
  },
};
