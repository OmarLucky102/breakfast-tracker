import { orderService } from '../services/orderService.js';
import { broadcastEvent } from '../utils/realtime.js';

export const orderController = {
  async getLast(req, res, next) {
    try {
      const memberId = req.query.member_id ? parseInt(req.query.member_id, 10) : req.user?.id || null;
      const restaurantId = req.query.restaurant_id ? parseInt(req.query.restaurant_id, 10) : null;
      const excludeSessionId = req.query.exclude_session_id
        ? parseInt(req.query.exclude_session_id, 10)
        : null;

      const lastOrder = orderService.getLastOrderForMember(
        memberId,
        restaurantId,
        excludeSessionId
      );
      res.json({ success: true, data: lastOrder });
    } catch (err) {
      next(err);
    }
  },

  async getSuggestion(req, res, next) {
    try {
      const requestedMemberId = req.query.member_id
        ? parseInt(req.query.member_id, 10)
        : req.user?.id || null;
      const restaurantId = req.query.restaurant_id ? parseInt(req.query.restaurant_id, 10) : null;
      const excludeSessionId = req.query.exclude_session_id
        ? parseInt(req.query.exclude_session_id, 10)
        : null;

      // Privacy check: only fetch suggestions for yourself unless leading an active session for that friend
      const suggestion = orderService.getOrderSuggestionForMember(
        requestedMemberId,
        restaurantId,
        excludeSessionId,
        req.user?.id || null
      );
      res.json({ success: true, data: suggestion });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const order = orderService.getOrderById(req.params.id);
      res.json({ success: true, data: order });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const { session_id, comment, items } = req.body;
      const member_id = req.body.member_id || (req.user ? req.user.id : null);
      const order = orderService.createOrder({
        session_id,
        member_id,
        comment,
        items,
        actingUserId: req.user?.id,
      });

      broadcastEvent('order:created', { session_id: order.session_id, order });
      res.status(201).json({
        success: true,
        data: order,
        message: 'Breakfast order placed successfully!',
      });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const { comment, items } = req.body;
      const order = orderService.updateOrder(req.params.id, {
        comment,
        items,
        actingUserId: req.user?.id,
      });

      broadcastEvent('order:updated', { session_id: order.session_id, order });
      res.json({
        success: true,
        data: order,
        message: 'Order updated successfully!',
      });
    } catch (err) {
      next(err);
    }
  },

  async updatePaid(req, res, next) {
    try {
      const { is_paid } = req.body;
      const order = orderService.updatePaymentStatus(req.params.id, is_paid, req.user?.id);

      broadcastEvent('order:paid_updated', { session_id: order.session_id, order });
      res.json({
        success: true,
        data: order,
        message: order.is_paid
          ? `Marked ${order.member_name}'s order as paid`
          : `Marked ${order.member_name}'s order as unpaid`,
      });
    } catch (err) {
      next(err);
    }
  },

  async delete(req, res, next) {
    try {
      const result = orderService.deleteOrder(req.params.id, req.user?.id);

      broadcastEvent('order:deleted', {
        session_id: result.session_id,
        order_id: Number(req.params.id),
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
