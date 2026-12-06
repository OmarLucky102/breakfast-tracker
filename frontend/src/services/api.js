/**
 * Centralized API service for Breakfast Tracker.
 * Strictly communicates with backend REST API endpoints.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  try {
    const response = await fetch(url, config);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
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
  // Members
  getMembers: () => request('/members'),
  getMember: (id) => request(`/members/${id}`),
  createMember: (name) => request('/members', { method: 'POST', body: JSON.stringify({ name }) }),
  updateMember: (id, name) => request(`/members/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }),
  deleteMember: (id) => request(`/members/${id}`, { method: 'DELETE' }),

  // Sessions
  getSessions: () => request('/sessions'),
  getCurrentSession: () => request('/sessions/current'),
  getSession: (id) => request(`/sessions/${id}`),
  getSessionOverview: (id) => request(`/sessions/${id}/overview`),
  createSession: (session_date) => request('/sessions', { method: 'POST', body: JSON.stringify({ session_date }) }),
  updateSessionStatus: (id, status) => request(`/sessions/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // Orders
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (orderData) => request('/orders', { method: 'POST', body: JSON.stringify(orderData) }),
  updateOrder: (id, orderData) => request(`/orders/${id}`, { method: 'PUT', body: JSON.stringify(orderData) }),
  deleteOrder: (id) => request(`/orders/${id}`, { method: 'DELETE' }),
};

export default api;
