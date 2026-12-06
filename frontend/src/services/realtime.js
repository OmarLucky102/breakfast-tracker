/**
 * Real-time WebSocket Event Client (Event/Listener pattern).
 * Replaces polling with instant push notifications from the backend.
 */

function getWebSocketUrl() {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

class RealtimeEventClient {
  constructor() {
    this.ws = null;
    this.listeners = new Map();
    this.statusListeners = new Set();
    this.status = 'disconnected';
    this.shouldReconnect = false;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
  }

  setStatus(nextStatus) {
    this.status = nextStatus;
    for (const cb of this.statusListeners) {
      cb(nextStatus);
    }
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.shouldReconnect = true;
    this.setStatus('connecting');

    try {
      const ws = new WebSocket(getWebSocketUrl());
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.setStatus('connected');
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          const { type, data } = message;
          if (!type) return;

          const specific = this.listeners.get(type);
          if (specific) {
            for (const cb of specific) {
              cb(data, message);
            }
          }

          const wildcard = this.listeners.get('*');
          if (wildcard) {
            for (const cb of wildcard) {
              cb(data, message);
            }
          }
        } catch (err) {
          console.warn('Invalid WebSocket payload:', err);
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.setStatus('disconnected');
        if (this.shouldReconnect) {
          const delay = Math.min(5000, 1000 + this.reconnectAttempts * 1000);
          this.reconnectAttempts += 1;
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.connect(), delay);
        }
      };

      ws.onerror = () => {
        // onclose will handle cleanup and reconnect
      };
    } catch {
      this.setStatus('disconnected');
    }
  }

  disconnect() {
    this.shouldReconnect = false;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  on(eventType, callback) {
    const types = Array.isArray(eventType) ? eventType : [eventType];
    for (const t of types) {
      if (!this.listeners.has(t)) {
        this.listeners.set(t, new Set());
      }
      this.listeners.get(t).add(callback);
    }

    return () => {
      for (const t of types) {
        const set = this.listeners.get(t);
        if (set) {
          set.delete(callback);
          if (set.size === 0) {
            this.listeners.delete(t);
          }
        }
      }
    };
  }

  onStatusChange(callback) {
    this.statusListeners.add(callback);
    callback(this.status);
    return () => {
      this.statusListeners.delete(callback);
    };
  }
}

export const realtime = new RealtimeEventClient();
export default realtime;
