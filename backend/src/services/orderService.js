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

  getOrderSuggestionForMember(
    memberId,
    restaurantId = null,
    excludeSessionId = null,
    actingUserId = null
  ) {
    if (!memberId) {
      throw new AppError('Member ID is required');
    }

    if (actingUserId && Number(memberId) !== Number(actingUserId)) {
      // Allow only if actingUser is Round Leader of excludeSessionId (when ordering on behalf of a friend)
      if (!excludeSessionId) {
        throw new AppError('You can only access your own order suggestions.', 403);
      }
      const sess = db
        .prepare('SELECT leader_id FROM breakfast_sessions WHERE id = ?')
        .get(excludeSessionId);
      if (sess?.leader_id && Number(sess.leader_id) !== Number(actingUserId)) {
        throw new AppError('Only the Round Leader can view suggestions while ordering for a friend.', 403);
      }
    }

    const itemsStmt = db.prepare(
      'SELECT menu_item_id, item_name, quantity, unit_price FROM order_items WHERE order_id = ? ORDER BY id ASC'
    );

    // Load live menu items for restaurantId so suggested items always carry current prices & IDs
    const liveMenu = restaurantId
      ? db
          .prepare('SELECT id, name, price FROM menu_items WHERE restaurant_id = ? AND is_available = 1')
          .all(restaurantId)
      : [];
    const menuById = new Map(liveMenu.map((m) => [m.id, m]));
    const menuByName = new Map(liveMenu.map((m) => [m.name.trim().toLowerCase(), m]));

    const hydrateWithLiveMenu = (rawItems) =>
      rawItems.map((it) => {
        const matchedMenu =
          (it.menu_item_id && menuById.get(it.menu_item_id)) ||
          menuByName.get((it.item_name || '').trim().toLowerCase());
        return {
          menu_item_id: matchedMenu ? matchedMenu.id : it.menu_item_id || null,
          item_name: matchedMenu ? matchedMenu.name : it.item_name,
          quantity: Number(it.quantity || 1),
          unit_price: matchedMenu ? Number(matchedMenu.price) : Number(it.unit_price || 0),
        };
      });

    if (restaurantId) {
      const restOrders = db
        .prepare(`
          SELECT o.id, o.comment, o.session_id, s.restaurant_id, r.name as restaurant_name
          FROM orders o
          JOIN breakfast_sessions s ON o.session_id = s.id
          LEFT JOIN restaurants r ON s.restaurant_id = r.id
          WHERE o.member_id = ? AND s.restaurant_id = ? AND (? IS NULL OR o.session_id != ?)
          ORDER BY o.id DESC
        `)
        .all(memberId, restaurantId, excludeSessionId, excludeSessionId);

      if (restOrders.length > 0) {
        const comboStats = new Map();
        const itemStats = new Map();

        for (const ord of restOrders) {
          const ordItems = itemsStmt.all(ord.id);
          if (ordItems.length === 0) continue;

          // Build order-invariant combo signature (item_name + quantity)
          const signature = ordItems
            .map((it) => `${it.item_name.trim().toLowerCase()}::${it.quantity}`)
            .sort()
            .join('|');

          const existingCombo = comboStats.get(signature);
          if (existingCombo) {
            existingCombo.count += 1;
          } else {
            comboStats.set(signature, {
              count: 1,
              order: ord,
              items: ordItems,
            });
          }

          for (const it of ordItems) {
            const norm = it.item_name.trim().toLowerCase();
            const entry = itemStats.get(norm) || {
              item_name: it.item_name.trim(),
              menu_item_id: it.menu_item_id || null,
              unit_price: it.unit_price,
              orders_count: 0,
              total_quantity: 0,
              qtyFreq: new Map(),
            };
            entry.orders_count += 1;
            entry.total_quantity += Number(it.quantity || 0);
            entry.qtyFreq.set(it.quantity, (entry.qtyFreq.get(it.quantity) || 0) + 1);
            itemStats.set(norm, entry);
          }
        }

        const sortedCombos = Array.from(comboStats.values()).sort(
          (a, b) => b.count - a.count || b.order.id - a.order.id
        );
        const bestCombo = sortedCombos[0] || null;
        const mostRecent = restOrders[0];

        const topRestaurantItems = Array.from(itemStats.values())
          .sort((a, b) => b.orders_count - a.orders_count || b.total_quantity - a.total_quantity)
          .slice(0, 6)
          .map((entry) => {
            let typicalQty = 1;
            let bestQtyCount = 0;
            for (const [qty, cnt] of entry.qtyFreq.entries()) {
              if (cnt > bestQtyCount) {
                bestQtyCount = cnt;
                typicalQty = qty;
              }
            }
            const [hydrated] = hydrateWithLiveMenu([
              {
                menu_item_id: entry.menu_item_id,
                item_name: entry.item_name,
                quantity: typicalQty,
                unit_price: entry.unit_price,
              },
            ]);
            return {
              ...hydrated,
              orders_count: entry.orders_count,
              total_quantity: entry.total_quantity,
            };
          });

        const pickedCombo = bestCombo && bestCombo.count >= 2 ? bestCombo : null;
        const recurringItems =
          !pickedCombo && restOrders.length >= 2
            ? topRestaurantItems.filter(
                (it) => it.orders_count >= 2 && it.orders_count >= Math.ceil(restOrders.length / 2)
              )
            : [];

        let source = 'last_at_restaurant';
        let chosenOrder = mostRecent;
        let chosenItems = hydrateWithLiveMenu(itemsStmt.all(mostRecent.id));
        let confidenceLabel = `Based on your last order at ${mostRecent.restaurant_name || 'this restaurant'}`;
        let comboFrequency = 1;
        const restaurantName = mostRecent.restaurant_name || 'this restaurant';

        if (pickedCombo) {
          source = 'frequent_habit';
          chosenOrder = pickedCombo.order;
          chosenItems = hydrateWithLiveMenu(pickedCombo.items);
          comboFrequency = pickedCombo.count;
          confidenceLabel = `Ordered this exact combo ${pickedCombo.count} of ${restOrders.length} times at ${restaurantName}`;
        } else if (recurringItems.length > 0) {
          source = 'frequent_habit';
          comboFrequency = recurringItems[0].orders_count;
          chosenItems = recurringItems.map((it) => ({
            menu_item_id: it.menu_item_id || null,
            item_name: it.item_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
          }));
          confidenceLabel = `Auto-picked your most ordered items at ${restaurantName} (${recurringItems[0].orders_count} of ${restOrders.length} times)`;
        }

        return {
          matched_restaurant: true,
          restaurant_id: restaurantId,
          restaurant_name: restaurantName,
          source,
          auto_pick_recommended: true,
          times_ordered_at_restaurant: restOrders.length,
          combo_frequency: comboFrequency,
          confidence_label: confidenceLabel,
          comment: chosenOrder.comment || '',
          items: chosenItems,
          top_restaurant_items: topRestaurantItems,
          last_order: {
            order_id: mostRecent.id,
            comment: mostRecent.comment || '',
            items: hydrateWithLiveMenu(itemsStmt.all(mostRecent.id)),
          },
        };
      }
    }

    // Fallback: user has never ordered from this specific restaurant before -> offer last overall (do NOT auto-pick)
    const fallbackLast = this.getLastOrderForMember(memberId, null, excludeSessionId);
    if (!fallbackLast) {
      return null;
    }

    return {
      matched_restaurant: false,
      restaurant_id: restaurantId || null,
      restaurant_name: fallbackLast.restaurant_name,
      source: 'last_overall',
      auto_pick_recommended: false,
      times_ordered_at_restaurant: 0,
      combo_frequency: 0,
      confidence_label: fallbackLast.restaurant_name
        ? `Your previous order from ${fallbackLast.restaurant_name}`
        : 'Your previous breakfast order',
      comment: fallbackLast.comment || '',
      items: fallbackLast.items,
      top_restaurant_items: [],
      last_order: fallbackLast,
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
