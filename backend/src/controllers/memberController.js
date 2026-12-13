import { memberService } from '../services/memberService.js';
import { broadcastEvent } from '../utils/realtime.js';
import { AppError } from '../utils/errors.js';

export const memberController = {
  async getAll(req, res, next) {
    try {
      const members = memberService.getAllMembers(req.user?.id || null);
      res.json({ success: true, data: members });
    } catch (err) {
      next(err);
    }
  },

  async getMyReport(req, res, next) {
    try {
      const report = memberService.getMyReport(req.user.id, {
        year: req.query.year,
        month: req.query.month,
      });
      res.json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      if (Number(req.params.id) !== req.user?.id) {
        throw new AppError('You can only view your own profile details.', 403);
      }
      const member = memberService.getMemberById(req.user.id);
      res.json({ success: true, data: member });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const { name, payment_info } = req.body;
      const member = memberService.createMember(name, payment_info);

      broadcastEvent('member:updated', { action: 'created', member });
      res.status(201).json({ success: true, data: member, message: 'Member added successfully' });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const { name, payment_info } = req.body;
      const member = memberService.updateMember(req.params.id, { name, payment_info });

      broadcastEvent('member:updated', { action: 'updated', member });
      res.json({ success: true, data: member, message: 'Member updated successfully' });
    } catch (err) {
      next(err);
    }
  },

  async delete(req, res, next) {
    try {
      const result = memberService.deleteMember(req.params.id);

      broadcastEvent('member:updated', { action: 'deleted', member_id: Number(req.params.id) });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
