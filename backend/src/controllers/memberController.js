import { memberService } from '../services/memberService.js';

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
      const { name } = req.body;
      const member = memberService.createMember(name);
      res.status(201).json({ success: true, data: member, message: 'Member added successfully' });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const { name } = req.body;
      const member = memberService.updateMember(req.params.id, name);
      res.json({ success: true, data: member, message: 'Member updated successfully' });
    } catch (err) {
      next(err);
    }
  },

  async delete(req, res, next) {
    try {
      const result = memberService.deleteMember(req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
};
