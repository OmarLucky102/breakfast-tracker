import { db } from '../database/db.js';
import { AppError } from '../utils/errors.js';
import { createAuthToken, verifyAuthToken } from '../utils/token.js';

export const authService = {
  getGoogleConfig() {
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
    const isConfigured = Boolean(clientId && clientSecret && !clientId.includes('your-google'));
    return {
      isConfigured,
      clientId: isConfigured ? clientId : '',
    };
  },

  getGoogleAuthUrl() {
    const { isConfigured, clientId } = this.getGoogleConfig();
    if (!isConfigured) {
      throw new AppError(
        'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env',
        400
      );
    }

    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback';
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  },

  async handleGoogleCallback(code) {
    const { isConfigured, clientId } = this.getGoogleConfig();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback';

    if (!isConfigured) {
      throw new AppError('Google OAuth credentials are not configured on the server', 400);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      console.error('Google token exchange error:', tokenData);
      throw new AppError(
        tokenData.error_description || 'Failed to exchange Google authorization code',
        400
      );
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const userData = await userRes.json();
    if (!userRes.ok || !userData.sub) {
      throw new AppError('Failed to fetch user profile from Google', 400);
    }

    const member = this.upsertGoogleMember({
      google_id: userData.sub,
      email: userData.email,
      name: userData.name || userData.given_name || userData.email?.split('@')[0] || 'Google User',
      avatar_url: userData.picture || '',
    });

    const token = createAuthToken({ memberId: member.id, email: member.email, name: member.name });
    return { token, member };
  },

  async verifyGoogleCredential(idToken) {
    if (!idToken) {
      throw new AppError('Missing Google ID token credential', 400);
    }

    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    const data = await res.json();

    if (!res.ok || data.error_description || !data.sub) {
      console.error('Google credential verification error:', data);
      throw new AppError(data.error_description || 'Invalid or expired Google credential', 401);
    }

    const { isConfigured, clientId } = this.getGoogleConfig();
    if (isConfigured && data.aud !== clientId) {
      throw new AppError('Google token audience mismatch', 401);
    }

    const member = this.upsertGoogleMember({
      google_id: data.sub,
      email: data.email,
      name: data.name || data.given_name || data.email?.split('@')[0] || 'Google User',
      avatar_url: data.picture || '',
    });

    const token = createAuthToken({ memberId: member.id, email: member.email, name: member.name });
    return { token, member };
  },

  upsertGoogleMember({ google_id, email, name, avatar_url }) {
    let member = db.prepare('SELECT * FROM members WHERE google_id = ?').get(google_id);

    if (member) {
      db.prepare(
        'UPDATE members SET name = COALESCE(?, name), email = COALESCE(?, email), avatar_url = COALESCE(?, avatar_url) WHERE id = ?'
      ).run(name, email || null, avatar_url || null, member.id);
      return this.getMemberById(member.id);
    }

    if (email) {
      member = db.prepare('SELECT * FROM members WHERE LOWER(email) = LOWER(?)').get(email);
      if (member) {
        db.prepare(
          'UPDATE members SET google_id = ?, name = COALESCE(?, name), avatar_url = COALESCE(?, avatar_url) WHERE id = ?'
        ).run(google_id, name, avatar_url || null, member.id);
        return this.getMemberById(member.id);
      }
    }

    // Link by exact display name only if that legacy member had no email or google_id attached
    member = db
      .prepare(
        'SELECT * FROM members WHERE LOWER(name) = LOWER(?) AND email IS NULL AND google_id IS NULL'
      )
      .get(name);
    if (member) {
      db.prepare(
        'UPDATE members SET google_id = ?, email = ?, avatar_url = ? WHERE id = ?'
      ).run(google_id, email || null, avatar_url || null, member.id);
      return this.getMemberById(member.id);
    }

    const result = db
      .prepare('INSERT INTO members (name, email, google_id, avatar_url) VALUES (?, ?, ?, ?)')
      .run(name, email || null, google_id, avatar_url || null);
    return this.getMemberById(result.lastInsertRowid);
  },

  getMemberById(id) {
    const member = db
      .prepare('SELECT id, name, email, google_id, avatar_url, payment_info, created_at FROM members WHERE id = ?')
      .get(id);
    if (!member) {
      throw new AppError('Member account not found', 404);
    }
    return member;
  },

  verifyUserToken(token) {
    const payload = verifyAuthToken(token);
    if (!payload || !payload.memberId) {
      throw new AppError('Invalid or expired authentication token', 401);
    }
    return this.getMemberById(payload.memberId);
  },
};
