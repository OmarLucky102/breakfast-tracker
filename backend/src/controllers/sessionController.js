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
      const { session_date } = req.body;
      const session = sessionService.createSession(session_date);
      res.status(201).json({ success: true, data: session, message: 'Breakfast session created successfully' });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req, res, next) {
    try {
      const { status } = req.body;
      const session = sessionService.updateSessionStatus(req.params.id, status);
      res.json({ 
        success: true, 
        data: session, 
        message: status === 'completed' ? 'Session marked as completed' : 'Session reopened' 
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
  }
};
