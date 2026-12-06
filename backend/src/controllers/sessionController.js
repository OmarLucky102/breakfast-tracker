import { sessionService } from '../services/sessionService.js';

export const sessionController = {
  async getAll(req, res, next) {
    try {
      const sessions = sessionService.getAllSessions();
      res.json({ success: true, data: sessions });
    } catch (err) {
      next(err);
    }
  },

  async getCurrent(req, res, next) {
    try {
      const session = sessionService.getCurrentOrTodaySession();
      res.json({ success: true, data: session });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const session = sessionService.getSessionById(req.params.id);
      res.json({ success: true, data: session });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const { session_date, restaurant_id, delivery_fee } = req.body;
      const leader_id = req.body.leader_id || (req.user ? req.user.id : null);
      const session = sessionService.createSession({
        session_date,
        leader_id,
        restaurant_id,
        delivery_fee,
      });
      res.status(201).json({
        success: true,
        data: session,
        message: 'Breakfast round opened successfully!',
      });
    } catch (err) {
      next(err);
    }
  },

  async updateRound(req, res, next) {
    try {
      const { restaurant_id, leader_id, delivery_fee } = req.body;
      const session = sessionService.updateRoundDetails(req.params.id, {
        restaurant_id,
        leader_id,
        delivery_fee,
      });
      res.json({
        success: true,
        data: session,
        message: 'Breakfast round settings updated',
      });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const { status } = req.body;
      const session = sessionService.updateSessionStatus(req.params.id, status);
      const msgMap = {
        active: 'Ordering reopened for this round',
        locked: 'Orders locked! Ready to send to restaurant.',
        completed: 'Session marked as completed',
      };
      res.json({
        success: true,
        data: session,
        message: msgMap[status] || 'Session status updated',
      });
    } catch (err) {
      next(err);
    }
  },

  async getOverview(req, res, next) {
    try {
      const overview = sessionService.getSessionOverview(req.params.id);
      res.json({ success: true, data: overview });
    } catch (err) {
      next(err);
    }
  },
};
