import { db } from "../database/db.js";
import { AppError } from "../utils/errors.js";

export const memberService = {
  getAllMembers() {
    const stmt = db.prepare(`
      SELECT 
        m.id, 
        m.name, 
        m.created_at,
        COUNT(o.id) as total_orders_placed,
        COALESCE(SUM(o.total_price), 0) as total_spent
      FROM members m
      LEFT JOIN orders o ON m.id = o.member_id
      GROUP BY m.id
      ORDER BY m.name ASC
    `);
    return stmt.all();
  },

  getMemberById(id) {
    const member = db.prepare("SELECT * FROM members WHERE id = ?").get(id);
    if (!member) {
      throw new AppError("Member not found", 404);
    }
    return member;
  },

  createMember(name) {
    const trimmed = (name || "").trim();
    if (!trimmed) {
      throw new AppError("Member name cannot be empty");
    }
    if (trimmed.length > 50) {
      throw new AppError("Member name cannot exceed 50 characters");
    }

    const existing = db
      .prepare("SELECT id FROM members WHERE LOWER(name) = LOWER(?)")
      .get(trimmed);
    if (existing) {
      throw new AppError(`Member "${trimmed}" already exists`);
    }

    const stmt = db.prepare("INSERT INTO members (name) VALUES (?)");
    const result = stmt.run(trimmed);
    return this.getMemberById(result.lastInsertRowid);
  },

  updateMember(id, name) {
    const trimmed = (name || "").trim();
    if (!trimmed) {
      throw new AppError("Member name cannot be empty");
    }
    if (trimmed.length > 50) {
      throw new AppError("Member name cannot exceed 50 characters");
    }

    const existing = db
      .prepare(
        "SELECT id FROM members WHERE LOWER(name) = LOWER(?) AND id != ?",
      )
      .get(trimmed, id);
    if (existing) {
      throw new AppError(
        `Another member with the name "${trimmed}" already exists`,
      );
    }

    const stmt = db.prepare("UPDATE members SET name = ? WHERE id = ?");
    const result = stmt.run(trimmed, id);
    if (result.changes === 0) {
      throw new AppError("Member not found", 404);
    }
    return this.getMemberById(id);
  },

  deleteMember(id) {
    // Check if member has orders in an active session
    const activeOrder = db
      .prepare(
        `
      SELECT o.id, s.session_date 
      FROM orders o
      JOIN breakfast_sessions s ON o.session_id = s.id
      WHERE o.member_id = ? AND s.status = 'active'
    `,
      )
      .get(id);

    if (activeOrder) {
      throw new AppError(
        "Cannot delete member who has an active order in an ongoing session. Please remove the order first.",
      );
    }

    const stmt = db.prepare("DELETE FROM members WHERE id = ?");
    const result = stmt.run(id);
    if (result.changes === 0) {
      throw new AppError("Member not found", 404);
    }
    return { success: true, message: "Member deleted successfully" };
  },
};
