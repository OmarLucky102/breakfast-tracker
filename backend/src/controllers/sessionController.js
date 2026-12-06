import { sessionService } from '../services/sessionService.js';
import { broadcastEvent } from '../utils/realtime.js';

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
      const {
        session_date,
        restaurant_id,
        delivery_fee,
        delivery_split_mode,
        mode,
        poll_restaurant_ids,
      } = req.body;
      const leader_id = req.user ? req.user.id : req.body.leader_id || null;
      const session = sessionService.createSession({
        session_date,
        leader_id,
        restaurant_id,
        delivery_fee,
        delivery_split_mode,
        mode,
        poll_restaurant_ids,
      });

      broadcastEvent('session:created', { session });
      res.status(201).json({
        success: true,
        data: session,
        message:
          session.status === 'voting'
            ? 'Restaurant vote opened! Waiting for friends to vote.'
            : 'Breakfast round opened successfully!',
      });
    } catch (err) {
      next(err);
    }
  },

  async vote(req, res, next) {
    try {
      const { restaurant_id } = req.body;
      const member_id = req.user ? req.user.id : req.body.member_id || null;
      const poll = sessionService.castVote(req.params.id, { member_id, restaurant_id });

      broadcastEvent('vote:updated', { session_id: Number(req.params.id), poll });
      res.json({
        success: true,
        data: poll,
        message: 'Vote recorded!',
      });
    } catch (err) {
      next(err);
    }
  },

  async closePoll(req, res, next) {
    try {
      const { restaurant_id, delivery_fee } = req.body;
      const session = sessionService.closePoll(
        req.params.id,
        { restaurant_id, delivery_fee },
        req.user?.id
      );

      broadcastEvent('session:status_changed', { session });
      res.json({
        success: true,
        data: session,
        message: `Voting closed! Ordering is now open for ${session.restaurant_name}.`,
      });
    } catch (err) {
      next(err);
    }
  },

  async updateRound(req, res, next) {
    try {
      const { restaurant_id, leader_id, delivery_fee, delivery_split_mode } = req.body;
      const session = sessionService.updateRoundDetails(
        req.params.id,
        {
          restaurant_id,
          leader_id,
          delivery_fee,
          delivery_split_mode,
        },
        req.user?.id
      );

      broadcastEvent('session:updated', { session });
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
      const session = sessionService.updateSessionStatus(req.params.id, status, req.user?.id);
      const msgMap = {
        voting: 'Restaurant poll reopened',
        active: 'Ordering reopened for this round',
        locked: 'Orders locked! Ready to send to restaurant.',
        completed: 'Session marked as completed',
      };

      broadcastEvent('session:status_changed', { session });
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
