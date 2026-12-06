import { memberService } from '../services/memberService.js';
import { broadcastEvent } from '../utils/realtime.js';

export const memberController = {
  async getAll(req, res, next) {
    try {
      const members = memberService.getAllMembers();
      res.json({ success: true, data: members });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const member = memberService.getMemberById(req.params.id);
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
