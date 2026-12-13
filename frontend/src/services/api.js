/**
 * Centralized API service for Breakfast Tracker.
 * Strictly communicates with backend REST API endpoints.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export function getAuthToken() {
  return localStorage.getItem('bt_auth_token');
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('bt_auth_token', token);
  } else {
    localStorage.removeItem('bt_auth_token');
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(url, config);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 && !endpoint.startsWith('/auth/')) {
        setAuthToken(null);
      }
      throw new Error(data.error || `Server error (${response.status})`);
    }

    return data;
  } catch (err) {
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please ensure backend is running.');
    }
    throw err;
  }
}

export const api = {
  // Auth (Google OAuth only)
  getAuthConfig: () => request('/auth/config'),
  getGoogleAuthUrl: () => request('/auth/google/url'),
  verifyGoogleCredential: (credential) =>
    request('/auth/google/verify', { method: 'POST', body: JSON.stringify({ credential }) }),
  getCurrentUser: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // App Settings (Billing / Salary Cycle)
  getSettings: () => request('/settings'),
  updateSettings: (payload) =>
    request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  // Members & Private Personal Report
  getMembers: () => request('/members'),
  getMember: (id) => request(`/members/${id}`),
  getMyReport: ({ year, month } = {}) => {
    const params = new URLSearchParams();
    if (year) params.set('year', year);
    if (month) params.set('month', month);
    const qs = params.toString();
    return request(`/members/me/report${qs ? `?${qs}` : ''}`);
  },
  createMember: (name, payment_info = '') =>
    request('/members', { method: 'POST', body: JSON.stringify({ name, payment_info }) }),
  updateMember: (id, payload) =>
    request(`/members/${id}`, {
      method: 'PUT',
      body: JSON.stringify(typeof payload === 'string' ? { name: payload } : payload),
    }),
  deleteMember: (id) => request(`/members/${id}`, { method: 'DELETE' }),

  // Restaurants & Menus
  getRestaurants: () => request('/restaurants'),
  getRestaurant: (id) => request(`/restaurants/${id}`),
  createRestaurant: (payload) =>
    request('/restaurants', { method: 'POST', body: JSON.stringify(payload) }),
  updateRestaurant: (id, payload) =>
    request(`/restaurants/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRestaurant: (id) => request(`/restaurants/${id}`, { method: 'DELETE' }),
  addMenuItem: (restaurantId, payload) =>
    request(`/restaurants/${restaurantId}/items`, { method: 'POST', body: JSON.stringify(payload) }),
  updateMenuItem: (itemId, payload) =>
    request(`/restaurants/items/${itemId}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMenuItem: (itemId) => request(`/restaurants/items/${itemId}`, { method: 'DELETE' }),

  // Sessions / Breakfast Rounds & Voting
  getSessions: () => request('/sessions'),
  getCurrentSession: () => request('/sessions/current'),
  getSession: (id) => request(`/sessions/${id}`),
  getSessionOverview: (id) => request(`/sessions/${id}/overview`),
  createSession: (payload) =>
    request('/sessions', {
      method: 'POST',
      body: JSON.stringify(typeof payload === 'string' ? { session_date: payload } : payload),
    }),
  castVote: (sessionId, restaurant_id) =>
    request(`/sessions/${sessionId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ restaurant_id }),
    }),
  closePoll: (sessionId, payload = {}) =>
    request(`/sessions/${sessionId}/close-poll`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSessionRound: (id, payload) =>
    request(`/sessions/${id}/round`, { method: 'PATCH', body: JSON.stringify(payload) }),
  updateSessionStatus: (id, status) =>
    request(`/sessions/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // Orders
  getLastOrder: (memberId, restaurantId, excludeSessionId) => {
    const params = new URLSearchParams();
    if (memberId) params.set('member_id', memberId);
    if (restaurantId) params.set('restaurant_id', restaurantId);
    if (excludeSessionId) params.set('exclude_session_id', excludeSessionId);
    return request(`/orders/last?${params.toString()}`);
  },
  getOrderSuggestion: (memberId, restaurantId, excludeSessionId) => {
    const params = new URLSearchParams();
    if (memberId) params.set('member_id', memberId);
    if (restaurantId) params.set('restaurant_id', restaurantId);
    if (excludeSessionId) params.set('exclude_session_id', excludeSessionId);
    return request(`/orders/suggestion?${params.toString()}`);
  },
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (orderData) =>
    request('/orders', { method: 'POST', body: JSON.stringify(orderData) }),
  updateOrder: (id, orderData) =>
    request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(orderData) }),
  updateOrderPaid: (id, is_paid) =>
    request(`/orders/${id}/paid`, { method: 'PATCH', body: JSON.stringify({ is_paid }) }),
  deleteOrder: (id) => request(`/orders/${id}`, { method: 'DELETE' }),
};

export default api;
