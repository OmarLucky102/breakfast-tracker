import { db } from '../database/db.js';
import { AppError } from '../utils/errors.js';
import { settingsService } from './settingsService.js';
import {
  formatShortRange,
  getCurrentAndLastCycles,
  getCycleBounds,
  getCycleKeyForDate,
} from '../utils/billingCycle.js';

export const memberService = {
  getAllMembers(actingUserId = null) {
    const stmt = db.prepare(`
      SELECT 
        m.id, 
        m.name, 
        CASE WHEN ? IS NOT NULL AND m.id = ? THEN m.email ELSE NULL END as email,
        CASE WHEN m.google_id IS NOT NULL THEN 1 ELSE 0 END as is_google_user,
        m.avatar_url,
        m.payment_info,
        m.created_at,
        CASE WHEN ? IS NOT NULL AND m.id = ? THEN COUNT(o.id) ELSE NULL END as total_orders_placed,
        CASE WHEN ? IS NOT NULL AND m.id = ? THEN COALESCE(SUM(o.total_price), 0) ELSE NULL END as total_spent
      FROM members m
      LEFT JOIN orders o ON m.id = o.member_id
      GROUP BY m.id
      ORDER BY m.name ASC
    `);
    return stmt.all(actingUserId, actingUserId, actingUserId, actingUserId, actingUserId, actingUserId);
  },

  getMyReport(userId, { year, month } = {}) {
    const member = this.getMemberById(userId);
    const monthStartDay = settingsService.getMonthStartDay();
    const cycleInfo = getCurrentAndLastCycles(new Date(), monthStartDay);

    const currentMonthStr = cycleInfo.current_month;
    const lastMonthStr = cycleInfo.last_month;
    const currentYearNum = Number(currentMonthStr.slice(0, 4));

    const yearPattern = /^\d{4}$/;
    const monthPattern = /^\d{4}-\d{2}$/;

    const selectedMonth =
      month && monthPattern.test(month.trim()) ? month.trim() : currentMonthStr;
    const selectedYear =
      year && yearPattern.test(year.trim())
        ? year.trim()
        : selectedMonth.slice(0, 4);

    const selectedCycleBounds = getCycleBounds(selectedMonth, monthStartDay);

    // Fetch all orders belonging strictly to this authenticated user, with session context
    const userOrdersRaw = db
      .prepare(`
        SELECT 
          o.id as order_id,
          o.session_id,
          o.comment,
          o.total_price as food_total,
          o.is_paid,
          o.created_at,
          s.session_date,
          s.status as session_status,
          s.delivery_fee,
          s.delivery_split_mode,
          s.leader_id,
          lm.name as leader_name,
          lm.payment_info as leader_payment_info,
          s.restaurant_id,
          r.name as restaurant_name
        FROM orders o
        JOIN breakfast_sessions s ON o.session_id = s.id
        LEFT JOIN restaurants r ON s.restaurant_id = r.id
        LEFT JOIN members lm ON s.leader_id = lm.id
        WHERE o.member_id = ?
        ORDER BY s.session_date DESC, o.id DESC
      `)
      .all(userId);

    // Compute exact delivery share per order using session totals (matches OrderOverview math)
    const sessionTotalsStmt = db.prepare(`
      SELECT 
        COUNT(*) as orders_count,
        COALESCE(SUM(total_price), 0) as total_food
      FROM orders
      WHERE session_id = ?
    `);

    const orderItemsStmt = db.prepare(`
      SELECT id, menu_item_id, item_name, quantity, unit_price, total_price
      FROM order_items
      WHERE order_id = ?
      ORDER BY id ASC
    `);

    const enrichedOrders = userOrdersRaw.map((o) => {
      const sessStats = sessionTotalsStmt.get(o.session_id);
      const count = sessStats?.orders_count || 1;
      const sessFoodTotal = Number(sessStats?.total_food || 0);
      const deliveryFee = Number(o.delivery_fee || 0);
      const foodTotal = Number(Number(o.food_total || 0).toFixed(2));

      let deliveryShare = count > 0 ? Number((deliveryFee / count).toFixed(2)) : 0;
      if (o.delivery_split_mode === 'proportional' && sessFoodTotal > 0) {
        deliveryShare = Number(((foodTotal / sessFoodTotal) * deliveryFee).toFixed(2));
      }

      const finalTotal = Number((foodTotal + deliveryShare).toFixed(2));
      const items = orderItemsStmt.all(o.order_id);
      const itemsCount = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
      const billingMonth = getCycleKeyForDate(o.session_date, monthStartDay);

      return {
        order_id: o.order_id,
        session_id: o.session_id,
        round_code: `BR-${String(o.session_id).padStart(4, '0')}`,
        session_date: o.session_date,
        month: billingMonth,
        year: billingMonth ? billingMonth.slice(0, 4) : (o.session_date || '').slice(0, 4),
        session_status: o.session_status,
        restaurant_id: o.restaurant_id || null,
        restaurant_name: o.restaurant_name || 'Custom Breakfast',
        leader_name: o.leader_name || 'Unassigned',
        leader_payment_info: o.leader_payment_info || '',
        comment: o.comment || '',
        is_paid: Boolean(o.is_paid),
        food_total: foodTotal,
        delivery_share: deliveryShare,
        total_price: finalTotal,
        items_count: itemsCount,
        items,
        created_at: o.created_at,
      };
    });

    const roundsLedRow = db
      .prepare('SELECT COUNT(*) as cnt FROM breakfast_sessions WHERE leader_id = ?')
      .get(userId);
    const votesCastRow = db
      .prepare('SELECT COUNT(*) as cnt FROM restaurant_votes WHERE member_id = ?')
      .get(userId);

    const summarizeSubset = (subset) => {
      let foodSpent = 0;
      let deliverySpent = 0;
      let totalSpent = 0;
      let paidAmount = 0;
      let unpaidAmount = 0;
      let paidCount = 0;
      let unpaidCount = 0;
      let itemsCount = 0;
      let biggestOrder = null;

      const restaurantMap = new Map();
      const itemMap = new Map();

      for (const ord of subset) {
        foodSpent += ord.food_total;
        deliverySpent += ord.delivery_share;
        totalSpent += ord.total_price;
        itemsCount += ord.items_count;

        if (ord.is_paid) {
          paidAmount += ord.total_price;
          paidCount += 1;
        } else {
          unpaidAmount += ord.total_price;
          unpaidCount += 1;
        }

        if (!biggestOrder || ord.total_price > biggestOrder.total_price) {
          biggestOrder = {
            order_id: ord.order_id,
            session_id: ord.session_id,
            round_code: ord.round_code,
            session_date: ord.session_date,
            restaurant_name: ord.restaurant_name,
            food_total: ord.food_total,
            delivery_share: ord.delivery_share,
            total_price: ord.total_price,
            items_count: ord.items_count,
          };
        }

        const rKey = ord.restaurant_id ? `id:${ord.restaurant_id}` : `name:${ord.restaurant_name}`;
        const rEntry = restaurantMap.get(rKey) || {
          restaurant_id: ord.restaurant_id,
          restaurant_name: ord.restaurant_name,
          orders_count: 0,
          food_spent: 0,
          total_spent: 0,
          items_count: 0,
        };
        rEntry.orders_count += 1;
        rEntry.food_spent = Number((rEntry.food_spent + ord.food_total).toFixed(2));
        rEntry.total_spent = Number((rEntry.total_spent + ord.total_price).toFixed(2));
        rEntry.items_count += ord.items_count;
        restaurantMap.set(rKey, rEntry);

        const seenItemsInOrder = new Set();
        for (const it of ord.items) {
          const normName = (it.item_name || '').trim().toLowerCase();
          if (!normName) continue;
          const iEntry = itemMap.get(normName) || {
            normalized_name: normName,
            item_name: it.item_name.trim(),
            total_quantity: 0,
            total_cost: 0,
            orders_count: 0,
          };
          iEntry.total_quantity += Number(it.quantity || 0);
          iEntry.total_cost = Number((iEntry.total_cost + Number(it.total_price || 0)).toFixed(2));
          if (!seenItemsInOrder.has(normName)) {
            iEntry.orders_count += 1;
            seenItemsInOrder.add(normName);
          }
          itemMap.set(normName, iEntry);
        }
      }

      const topRestaurants = Array.from(restaurantMap.values()).sort(
        (a, b) => b.orders_count - a.orders_count || b.food_spent - a.food_spent
      );
      const topItems = Array.from(itemMap.values()).sort(
        (a, b) => b.total_quantity - a.total_quantity || b.total_cost - a.total_cost
      );

      const ordersCount = subset.length;
      return {
        orders_count: ordersCount,
        items_count: itemsCount,
        unique_restaurants_count: topRestaurants.length,
        unique_items_count: topItems.length,
        food_spent: Number(foodSpent.toFixed(2)),
        delivery_spent: Number(deliverySpent.toFixed(2)),
        total_spent: Number(totalSpent.toFixed(2)),
        avg_food_per_order: ordersCount > 0 ? Number((foodSpent / ordersCount).toFixed(2)) : 0,
        avg_total_per_order: ordersCount > 0 ? Number((totalSpent / ordersCount).toFixed(2)) : 0,
        paid_amount: Number(paidAmount.toFixed(2)),
        unpaid_amount: Number(unpaidAmount.toFixed(2)),
        paid_count: paidCount,
        unpaid_count: unpaidCount,
        biggest_order: biggestOrder,
        most_ordered_restaurant: topRestaurants[0] || null,
        most_consumed_item: topItems[0] || null,
        top_restaurants: topRestaurants,
        top_items: topItems,
      };
    };

    const thisMonthOrders = enrichedOrders.filter((o) => o.month === currentMonthStr);
    const lastMonthOrders = enrichedOrders.filter((o) => o.month === lastMonthStr);
    const selectedMonthOrders = enrichedOrders.filter((o) => o.month === selectedMonth);
    const yearOrders = enrichedOrders.filter((o) => o.year === selectedYear);

    const thisMonthSummary = summarizeSubset(thisMonthOrders);
    const lastMonthSummary = summarizeSubset(lastMonthOrders);
    const selectedMonthSummary = summarizeSubset(selectedMonthOrders);
    const yearSummary = summarizeSubset(yearOrders);
    const allTimeSummary = summarizeSubset(enrichedOrders);

    // Whole year 12-month breakdown (Jan..Dec for selectedYear)
    const MONTH_NAMES = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const monthlyBreakdown = MONTH_NAMES.map((label, idx) => {
      const mKey = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const bounds = getCycleBounds(mKey, monthStartDay);
      const mOrders = yearOrders.filter((o) => o.month === mKey);
      const mSum = summarizeSubset(mOrders);
      return {
        month: mKey,
        label,
        start_date: bounds.start_date,
        end_date: bounds.end_date,
        range_label: bounds.range_label,
        orders_count: mSum.orders_count,
        items_count: mSum.items_count,
        food_spent: mSum.food_spent,
        delivery_spent: mSum.delivery_spent,
        total_spent: mSum.total_spent,
        most_ordered_restaurant: mSum.most_ordered_restaurant,
        most_consumed_item: mSum.most_consumed_item,
      };
    });

    const yearStartDate = monthlyBreakdown[0]?.start_date || `${selectedYear}-01-01`;
    const yearEndDate = monthlyBreakdown[11]?.end_date || `${selectedYear}-12-31`;

    // Month-over-month deltas (This Month vs Last Month)
    const foodDiff = Number((thisMonthSummary.food_spent - lastMonthSummary.food_spent).toFixed(2));
    const totalDiff = Number((thisMonthSummary.total_spent - lastMonthSummary.total_spent).toFixed(2));
    const foodChangePct =
      lastMonthSummary.food_spent > 0
        ? Number(((foodDiff / lastMonthSummary.food_spent) * 100).toFixed(1))
        : null;
    const totalChangePct =
      lastMonthSummary.total_spent > 0
        ? Number(((totalDiff / lastMonthSummary.total_spent) * 100).toFixed(1))
        : null;

    // Available years & months from user's own history (+ current year/month)
    const yearsSet = new Set([String(currentYearNum), selectedYear]);
    const monthsSet = new Set([currentMonthStr, lastMonthStr, selectedMonth]);
    for (const o of enrichedOrders) {
      if (o.year) yearsSet.add(o.year);
      if (o.month) monthsSet.add(o.month);
    }

    const availableYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    const availableMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));

    const unpaidOrders = enrichedOrders.filter((o) => !o.is_paid);

    return {
      profile: {
        id: member.id,
        name: member.name,
        email: member.email,
        avatar_url: member.avatar_url,
        payment_info: member.payment_info || '',
        created_at: member.created_at,
        rounds_led_count: roundsLedRow?.cnt || 0,
        votes_cast_count: votesCastRow?.cnt || 0,
      },
      periods: {
        month_start_day: monthStartDay,
        current_month: currentMonthStr,
        current_cycle: cycleInfo.current_cycle,
        last_month: lastMonthStr,
        last_cycle: cycleInfo.last_cycle,
        selected_month: selectedMonth,
        selected_cycle: selectedCycleBounds,
        selected_year: selectedYear,
        year_range_label: formatShortRange(yearStartDate, yearEndDate),
        year_start_date: yearStartDate,
        year_end_date: yearEndDate,
        available_years: availableYears,
        available_months: availableMonths,
      },
      this_month: thisMonthSummary,
      last_month: lastMonthSummary,
      month_comparison: {
        food_diff: foodDiff,
        total_diff: totalDiff,
        food_change_pct: foodChangePct,
        total_change_pct: totalChangePct,
        orders_diff: thisMonthSummary.orders_count - lastMonthSummary.orders_count,
      },
      selected_month: selectedMonthSummary,
      year_summary: yearSummary,
      all_time: allTimeSummary,
      monthly_breakdown: monthlyBreakdown,
      unpaid_orders: unpaidOrders,
      orders: enrichedOrders,
    };
  },

  getMemberById(id) {
    const member = db.prepare('SELECT * FROM members WHERE id = ?').get(id);
    if (!member) {
      throw new AppError('Member not found', 404);
    }
    return member;
  },

  createMember(name, paymentInfo = '') {
    const trimmed = (name || '').trim();
    if (!trimmed) {
      throw new AppError('Member name cannot be empty');
    }
    if (trimmed.length > 50) {
      throw new AppError('Member name cannot exceed 50 characters');
    }

    const existing = db
      .prepare('SELECT id FROM members WHERE LOWER(name) = LOWER(?)')
      .get(trimmed);
    if (existing) {
      throw new AppError(`Member "${trimmed}" already exists`);
    }

    const stmt = db.prepare('INSERT INTO members (name, payment_info) VALUES (?, ?)');
    const result = stmt.run(trimmed, (paymentInfo || '').trim());
    return this.getMemberById(result.lastInsertRowid);
  },

  updateMember(id, payload) {
    const existingMember = this.getMemberById(id);
    const nameInput = typeof payload === 'string' ? payload : payload?.name;
    const paymentInput = typeof payload === 'object' ? payload?.payment_info : undefined;

    const trimmed = nameInput !== undefined ? (nameInput || '').trim() : existingMember.name;
    if (!trimmed) {
      throw new AppError('Member name cannot be empty');
    }
    if (trimmed.length > 50) {
      throw new AppError('Member name cannot exceed 50 characters');
    }

    const nextPaymentInfo =
      paymentInput !== undefined ? (paymentInput || '').trim() : existingMember.payment_info || '';

    db.prepare('UPDATE members SET name = ?, payment_info = ? WHERE id = ?').run(
      trimmed,
      nextPaymentInfo,
      id
    );
    return this.getMemberById(id);
  },

  deleteMember(id) {
    const activeOrder = db
      .prepare(`
        SELECT o.id, s.session_date 
        FROM orders o
        JOIN breakfast_sessions s ON o.session_id = s.id
        WHERE o.member_id = ? AND s.status IN ('active', 'locked')
      `)
      .get(id);

    if (activeOrder) {
      throw new AppError(
        'Cannot delete member who has an order in an ongoing breakfast round. Please remove the order first.'
      );
    }

    const stmt = db.prepare('DELETE FROM members WHERE id = ?');
    const result = stmt.run(id);
    if (result.changes === 0) {
      throw new AppError('Member not found', 404);
    }
    return { success: true, message: 'Member deleted successfully' };
  },
};
