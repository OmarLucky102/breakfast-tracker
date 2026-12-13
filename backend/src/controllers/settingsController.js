import { settingsService } from '../services/settingsService.js';
import { broadcastEvent } from '../utils/realtime.js';

export const settingsController = {
  getSettings(req, res, next) {
    try {
      const settings = settingsService.getSettings();
      res.json({ success: true, data: settings });
    } catch (err) {
      next(err);
    }
  },

  updateSettings(req, res, next) {
    try {
      const { month_start_day } = req.body;
      const settings = settingsService.updateSettings({ month_start_day });

      broadcastEvent('settings:updated', {
        settings,
        updated_by: req.user?.name || null,
      });

      res.json({
        success: true,
        data: settings,
        message: `Month calculation now starts on day ${settings.month_start_day} (${settings.current_cycle.range_label}).`,
      });
    } catch (err) {
      next(err);
    }
  },
};
