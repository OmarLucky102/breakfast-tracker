import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Toast from './components/Toast';
import Dashboard from './pages/Dashboard';
import PlaceOrder from './pages/PlaceOrder';
import OrderOverview from './pages/OrderOverview';
import History from './pages/History';
import Members from './pages/Members';
import api from './services/api';

export default function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [currentSession, setCurrentSession] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [appLoading, setAppLoading] = useState(true);

  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, 4000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const loadCurrentSession = async () => {
    try {
      setAppLoading(true);
      const res = await api.getCurrentSession();
      setCurrentSession(res.data);
    } catch (err) {
      // Graceful silent fallback on initial boot; page components handle their own state
      console.warn('Backend not currently reachable:', err.message);
    } finally {
      setAppLoading(false);
    }
  };

  useEffect(() => {
    loadCurrentSession();
  }, []);

  const handleSelectOrderForEdit = (order) => {
    setEditingOrder(order);
    setCurrentPage('place-order');
  };

  const handleSelectSession = (session) => {
    setCurrentSession(session);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFFDF9] text-stone-800">
      {/* Toast Notification Container */}
      <Toast toasts={toasts} removeToast={removeToast} />

      {/* Responsive Sidebar */}
      <Sidebar
        currentPage={currentPage}
        setCurrentPage={(page) => {
          if (page !== 'place-order' && editingOrder) {
            setEditingOrder(null);
          }
          setCurrentPage(page);
        }}
        currentSession={currentSession}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {appLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
            <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-stone-500 font-semibold text-sm">Initializing Breakfast Tracker...</p>
          </div>
        ) : (
          <>
            {currentPage === 'dashboard' && (
              <Dashboard
                currentSession={currentSession}
                setCurrentPage={setCurrentPage}
                onSelectOrderForEdit={handleSelectOrderForEdit}
                showToast={showToast}
              />
            )}

            {currentPage === 'place-order' && (
              <PlaceOrder
                currentSession={currentSession}
                editingOrder={editingOrder}
                setEditingOrder={setEditingOrder}
                setCurrentPage={setCurrentPage}
                showToast={showToast}
              />
            )}

            {currentPage === 'overview' && (
              <OrderOverview
                currentSession={currentSession}
                onSessionChange={handleSelectSession}
                onEditOrder={handleSelectOrderForEdit}
                setCurrentPage={setCurrentPage}
                showToast={showToast}
              />
            )}

            {currentPage === 'history' && (
              <History
                onSelectSession={handleSelectSession}
                currentSession={currentSession}
                setCurrentPage={setCurrentPage}
                showToast={showToast}
              />
            )}

            {currentPage === 'members' && (
              <Members showToast={showToast} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
