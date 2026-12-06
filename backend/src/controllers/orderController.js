import { orderService } from '../services/orderService.js';

export const orderController = {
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
      const order = orderService.createOrder({ session_id, member_id, comment, items });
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
      const order = orderService.updateOrder(req.params.id, { comment, items });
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
      const order = orderService.updatePaymentStatus(req.params.id, is_paid);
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
      const result = orderService.deleteOrder(req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
