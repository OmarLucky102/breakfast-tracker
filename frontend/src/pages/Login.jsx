import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import api, { setAuthToken } from '../services/api';

export default function Login({ onLoginSuccess, showToast }) {
  const [loading, setLoading] = useState(false);
  const [googleConfig, setGoogleConfig] = useState({ isConfigured: false, clientId: '' });
  const [configLoading, setConfigLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const googleBtnRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authToken = params.get('auth_token');
    const authError = params.get('auth_error');

    if (authToken) {
      setLoading(true);
      setAuthToken(authToken);
      window.history.replaceState({}, document.title, window.location.pathname);
      api
        .getCurrentUser()
        .then((res) => {
          showToast(`Welcome, ${res.data.name}!`, 'success');
          onLoginSuccess(res.data);
        })
        .catch((err) => {
          setAuthToken(null);
          setErrorMessage(err.message || 'Failed to verify Google session');
        })
        .finally(() => setLoading(false));
    } else if (authError) {
      setErrorMessage(authError);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    api
      .getAuthConfig()
      .then((res) => {
        setGoogleConfig(res.data || { isConfigured: false, clientId: '' });
      })
      .catch((err) => {
        setErrorMessage(err.message || 'Could not reach backend server.');
      })
      .finally(() => {
        setConfigLoading(false);
      });
  }, []);

  useEffect(() => {
    const clientId = googleConfig.clientId || import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!googleConfig.isConfigured || !clientId || !googleBtnRef.current) return;

    const tryInitGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return false;
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleGoogleCredentialResponse,
        });
        googleBtnRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          width: 300,
        });
        return true;
      } catch (err) {
        console.warn('Google button render note:', err);
        return false;
      }
    };

    if (!tryInitGoogleButton()) {
      const timer = setInterval(() => {
        if (tryInitGoogleButton()) {
          clearInterval(timer);
        }
      }, 300);
      return () => clearInterval(timer);
    }
  }, [googleConfig.isConfigured, googleConfig.clientId]);

  const handleGoogleCredentialResponse = async (response) => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await api.verifyGoogleCredential(response.credential);
      setAuthToken(res.data.token);
      showToast(res.message || `Welcome, ${res.data.user.name}!`, 'success');
      onLoginSuccess(res.data.user);
    } catch (err) {
      setErrorMessage(err.message || 'Google sign-in verification failed');
      showToast(err.message || 'Google sign-in failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRedirectLogin = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const res = await api.getGoogleAuthUrl();
      if (res.data?.url) {
        window.location.href = res.data.url;
      }
    } catch (err) {
      setErrorMessage(err.message || 'Could not start Google Sign-In');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090A0D] flex flex-col justify-center items-center p-4 selection:bg-[#6897FF]/30">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/logo.jpeg"
            alt="Breakfast Tracker logo"
            className="inline-block w-16 h-16 rounded-3xl object-cover border border-white/10 shadow-lg mb-2"
          />
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-3xl font-black tracking-tight text-white">Breakfast</h1>
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#6897FF]/20 text-[#8BB2FF] border border-[#6897FF]/30">
              Tracker
            </span>
          </div>
          <p className="text-zinc-400 text-sm font-medium">
            Friends morning breakfast rounds &amp; spending analytics
          </p>
        </div>

        <div className="bg-[#121418] rounded-3xl p-6 sm:p-8 border border-white/[0.08] shadow-2xl space-y-6">
          <div className="space-y-1.5 text-center">
            <h2 className="text-xl font-black text-white">Sign in with Google</h2>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
              Sign in with your Google account to open a breakfast round, pick from restaurant menus, and track your spending.
            </p>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-start gap-2.5 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {configLoading ? (
            <div className="py-6 flex flex-col items-center gap-2 text-zinc-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#6897FF]" />
              <span>Connecting to authentication service...</span>
            </div>
          ) : googleConfig.isConfigured ? (
            <div className="flex flex-col items-center gap-3.5">
              {/* Official Google Identity Button */}
              <div
                ref={googleBtnRef}
                className="min-h-[44px] w-full max-w-full overflow-x-auto flex items-center justify-center"
              />

              <div className="w-full flex items-center gap-3 text-[11px] text-zinc-500 font-semibold">
                <div className="flex-1 h-px bg-white/10" />
                <span>or</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              {/* OAuth Redirect Fallback Button */}
              <button
                type="button"
                onClick={handleRedirectLogin}
                disabled={loading}
                className="w-full py-3 px-4 rounded-2xl border border-white/10 hover:border-[#6897FF]/50 bg-[#191C22] hover:bg-[#20242C] text-white font-bold text-sm transition-all flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin text-[#6897FF]" /> : <GoogleIcon />}
                <span>{loading ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-2">
              <p className="font-bold">Google OAuth is not configured yet</p>
              <p className="text-amber-300/80 leading-relaxed">
                Set <code className="bg-white/10 px-1 rounded font-mono">GOOGLE_CLIENT_ID</code> and{' '}
                <code className="bg-white/10 px-1 rounded font-mono">GOOGLE_CLIENT_SECRET</code> in{' '}
                <code className="font-mono">backend/.env</code> and restart the backend server.
              </p>
            </div>
          )}

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-center gap-2 text-[11px] text-zinc-400 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Authenticated exclusively with Google OAuth 2.0</span>
          </div>
        </div>

        <p className="text-center text-xs text-zinc-500">
          Breakfast Tracker • Group Morning Ordering
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}
