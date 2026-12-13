import { db } from '../database/db.js';
import { AppError } from '../utils/errors.js';
import {
  DEFAULT_MONTH_START_DAY,
  getCurrentAndLastCycles,
  normalizeMonthStartDay,
} from '../utils/billingCycle.js';

export const settingsService = {
  getMonthStartDay() {
    try {
      const row = db
        .prepare("SELECT value FROM app_settings WHERE key = 'month_start_day'")
        .get();
      if (!row) return DEFAULT_MONTH_START_DAY;
      return normalizeMonthStartDay(row.value);
    } catch {
      return DEFAULT_MONTH_START_DAY;
    }
  },

  getSettings() {
    const monthStartDay = this.getMonthStartDay();
    const cycleInfo = getCurrentAndLastCycles(new Date(), monthStartDay);
    return {
      month_start_day: monthStartDay,
      current_cycle: cycleInfo.current_cycle,
      last_cycle: cycleInfo.last_cycle,
      today_date: cycleInfo.today_date,
    };
  },

  updateSettings({ month_start_day }) {
    if (month_start_day === undefined || month_start_day === null || month_start_day === '') {
      throw new AppError('month_start_day is required');
    }

    const parsed = Number(month_start_day);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
      throw new AppError('Month start day must be a whole number between 1 and 31');
    }

    db.prepare(`
      INSERT INTO app_settings (key, value, updated_at)
      VALUES ('month_start_day', ?, datetime('now', 'localtime'))
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = excluded.updated_at
    `).run(String(parsed));

    return this.getSettings();
  },
};
