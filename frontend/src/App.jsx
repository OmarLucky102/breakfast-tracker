import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Toast from './components/Toast';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import PlaceOrder from './pages/PlaceOrder';
import OrderOverview from './pages/OrderOverview';
import Restaurants from './pages/Restaurants';
import History from './pages/History';
import Members from './pages/Members';
import api, { getAuthToken, setAuthToken } from './services/api';
import realtime from './services/realtime';
import { useRealtimeEvents } from './hooks/useRealtimeEvent';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [currentSession, setCurrentSession] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [appLoading, setAppLoading] = useState(false);
  const [wsStatus, setWsStatus] = useState('disconnected');

  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => removeToast(id), 4000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    api
      .getCurrentUser()
      .then((res) => {
        setCurrentUser(res.data);
      })
      .catch(() => {
        setAuthToken(null);
        setCurrentUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const loadCurrentSession = async () => {
    try {
      setAppLoading(true);
      const res = await api.getCurrentSession();
      setCurrentSession(res.data);
    } catch (err) {
      console.warn('Could not fetch current round:', err.message);
    } finally {
      setAppLoading(false);
    }
  };

  // Manage WebSocket lifecycle when authenticated
  useEffect(() => {
    const unsubscribeStatus = realtime.onStatusChange(setWsStatus);

    if (currentUser) {
      loadCurrentSession();
      realtime.connect();
    } else {
      realtime.disconnect();
    }

    return () => {
      unsubscribeStatus();
      realtime.disconnect();
    };
  }, [currentUser]);

  // Listen to global session & order events so every client stays synced + gets live alerts
  useRealtimeEvents(
    ['session:created', 'session:updated', 'session:status_changed', 'order:created'],
    (data, msg) => {
      if (msg.type === 'order:created' && data?.order) {
        if (currentUser && data.order.member_id !== currentUser.id) {
          showToast(`${data.order.member_name} submitted their breakfast order!`, 'info');
        }
        return;
      }

      if (!data?.session) return;
      if (msg.type === 'session:created') {
        setCurrentSession(data.session);
        if (currentUser && data.session.leader_id !== currentUser.id) {
          showToast(
            data.session.status === 'voting'
              ? `${data.session.leader_name || 'Someone'} started a restaurant vote!`
              : `${data.session.leader_name || 'Someone'} opened a new breakfast round!`,
            'info'
          );
        }
      } else if (!currentSession || data.session.id === currentSession.id) {
        setCurrentSession(data.session);
        if (
          msg.type === 'session:status_changed' &&
          currentUser &&
          data.session.leader_id !== currentUser.id
        ) {
          if (data.session.status === 'active' && data.session.restaurant_name) {
            showToast(`Ordering is now open for ${data.session.restaurant_name}!`, 'info');
          } else if (data.session.status === 'locked') {
            showToast('Orders are now locked by the Round Leader.', 'info');
          } else if (data.session.status === 'completed') {
            showToast('Breakfast round marked as completed.', 'info');
          }
        }
      }
    }
  );

  const handleLogout = async () => {
    try {
      await api.logout().catch(() => {});
    } finally {
      realtime.disconnect();
      setAuthToken(null);
      setCurrentUser(null);
      setCurrentSession(null);
      setCurrentPage('dashboard');
      showToast('Signed out successfully', 'info');
    }
  };

  const handleSelectOrderForEdit = (order) => {
    setEditingOrder(order);
    setCurrentPage('place-order');
  };

  const handleSelectSession = (session) => {
    setCurrentSession(session);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FFFDF9] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-500 font-semibold text-xs">Checking Google session...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <Toast toasts={toasts} removeToast={removeToast} />
        <Login onLoginSuccess={setCurrentUser} showToast={showToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFDF9] text-stone-800">
      <Toast toasts={toasts} removeToast={removeToast} />

      <Sidebar
        currentPage={currentPage}
        setCurrentPage={(page) => {
          if (page !== 'place-order' && editingOrder) {
            setEditingOrder(null);
          }
          setCurrentPage(page);
        }}
        currentSession={currentSession}
        currentUser={currentUser}
        wsStatus={wsStatus}
        onLogout={handleLogout}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {appLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
            <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-stone-500 font-semibold text-sm">Loading breakfast round...</p>
          </div>
        ) : (
          <>
            {currentPage === 'dashboard' && (
              <Dashboard
                currentSession={currentSession}
                currentUser={currentUser}
                onSessionChange={handleSelectSession}
                setCurrentPage={setCurrentPage}
                onSelectOrderForEdit={handleSelectOrderForEdit}
                showToast={showToast}
              />
            )}

            {currentPage === 'place-order' && (
              <PlaceOrder
                currentSession={currentSession}
                currentUser={currentUser}
                editingOrder={editingOrder}
                setEditingOrder={setEditingOrder}
                setCurrentPage={setCurrentPage}
                showToast={showToast}
              />
            )}

            {currentPage === 'overview' && (
              <OrderOverview
                currentSession={currentSession}
                currentUser={currentUser}
                onSessionChange={handleSelectSession}
                onEditOrder={handleSelectOrderForEdit}
                setCurrentPage={setCurrentPage}
                showToast={showToast}
              />
            )}

            {currentPage === 'restaurants' && <Restaurants showToast={showToast} />}

            {currentPage === 'history' && (
              <History
                onSelectSession={handleSelectSession}
                currentSession={currentSession}
                currentUser={currentUser}
                setCurrentPage={setCurrentPage}
                showToast={showToast}
              />
            )}

            {currentPage === 'members' && (
              <Members currentUser={currentUser} showToast={showToast} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
