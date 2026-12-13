import { authService } from '../services/authService.js';

export const authController = {
  getConfig(req, res) {
    const config = authService.getGoogleConfig();
    res.json({ success: true, data: config });
  },

  getGoogleUrl(req, res, next) {
    try {
      const url = authService.getGoogleAuthUrl();
      res.json({ success: true, data: { url } });
    } catch (err) {
      next(err);
    }
  },

  async handleGoogleCallback(req, res) {
    const inferredOrigin = `${req.protocol}://${req.get('host')}`;
    const fallbackUrl = process.env.NODE_ENV === 'production' ? inferredOrigin : 'http://localhost:5173';
    const frontendUrl = (process.env.FRONTEND_URL || fallbackUrl).replace(/\/$/, '');
    try {
      const { code, error } = req.query;
      if (error) {
        return res.redirect(`${frontendUrl}/?auth_error=${encodeURIComponent(`Google sign-in canceled: ${error}`)}`);
      }
      if (!code) {
        return res.redirect(`${frontendUrl}/?auth_error=${encodeURIComponent('No authorization code received from Google')}`);
      }

      const { token, member } = await authService.handleGoogleCallback(code);
      res.redirect(
        `${frontendUrl}/?auth_token=${encodeURIComponent(token)}&auth_name=${encodeURIComponent(member.name)}`
      );
    } catch (err) {
      console.error('OAuth Callback Error:', err);
      res.redirect(
        `${frontendUrl}/?auth_error=${encodeURIComponent(err.message || 'Google authentication failed')}`
      );
    }
  },

  async verifyGoogleCredential(req, res, next) {
    try {
      const { credential } = req.body;
      const { token, member } = await authService.verifyGoogleCredential(credential);
      res.json({
        success: true,
        data: { token, user: member },
        message: `Welcome, ${member.name}! Signed in with Google.`,
      });
    } catch (err) {
      next(err);
    }
  },

  getMe(req, res) {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Not authenticated' });
    }
    res.json({ success: true, data: req.user });
  },

  logout(req, res) {
    res.json({ success: true, message: 'Logged out successfully' });
  },
};
