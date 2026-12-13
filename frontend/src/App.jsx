import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Toast from "./components/Toast";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PlaceOrder from "./pages/PlaceOrder";
import OrderOverview from "./pages/OrderOverview";
import Restaurants from "./pages/Restaurants";
import History from "./pages/History";
import Members from "./pages/Members";
import MyProfile from "./pages/MyProfile";
import Settings from "./pages/Settings";
import api, { getAuthToken, setAuthToken } from "./services/api";
import realtime from "./services/realtime";
import { useRealtimeEvents } from "./hooks/useRealtimeEvent";
import { getCurrentAndLastCycles } from "./utils/billingCycle";

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [overviewViewMode, setOverviewViewMode] = useState("index");
  const [currentSession, setCurrentSession] = useState(null);
  const [allSessions, setAllSessions] = useState([]);
  const [appSettings, setAppSettings] = useState(() => getCurrentAndLastCycles(new Date(), 26));
  const [editingOrder, setEditingOrder] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [appLoading, setAppLoading] = useState(false);
  const [wsStatus, setWsStatus] = useState("disconnected");

  const showToast = (message, type = "success") => {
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

  const refreshSessionsList = async () => {
    try {
      const res = await api.getSessions();
      setAllSessions(res.data || []);
    } catch {}
  };

  const loadCurrentSession = async () => {
    try {
      setAppLoading(true);
      const [currRes, listRes, settingsRes] = await Promise.all([
        api.getCurrentSession(),
        api.getSessions(),
        api.getSettings().catch(() => null),
      ]);
      setCurrentSession(currRes.data);
      setAllSessions(listRes.data || []);
      if (settingsRes?.data) {
        setAppSettings(settingsRes.data);
      }
    } catch (err) {
      console.warn("Could not fetch current round:", err.message);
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
    [
      "session:created",
      "session:updated",
      "session:status_changed",
      "order:created",
      "order:updated",
      "order:paid_updated",
      "order:deleted",
      "settings:updated",
    ],
    (data, msg) => {
      if (msg.type === "settings:updated" && data?.settings) {
        setAppSettings(data.settings);
        if (currentUser && data.updated_by !== currentUser.name) {
          showToast(
            `Month cycle updated to start on Day ${data.settings.month_start_day} (${data.settings.current_cycle?.range_label || ""})`,
            "info",
          );
        }
        return;
      }

      if (
        [
          "order:created",
          "order:updated",
          "order:paid_updated",
          "order:deleted",
        ].includes(msg.type)
      ) {
        refreshSessionsList();
        if (
          msg.type === "order:created" &&
          data?.order &&
          currentUser &&
          data.order.member_id !== currentUser.id
        ) {
          showToast(
            `${data.order.member_name} submitted their breakfast order!`,
            "info",
          );
        }
        return;
      }

      if (!data?.session) return;
      refreshSessionsList();
      if (msg.type === "session:created") {
        setCurrentSession(data.session);
        if (currentUser && data.session.leader_id !== currentUser.id) {
          showToast(
            data.session.status === "voting"
              ? `${data.session.leader_name || "Someone"} started a restaurant vote!`
              : `${data.session.leader_name || "Someone"} opened a new breakfast round!`,
            "info",
          );
        }
      } else if (!currentSession || data.session.id === currentSession.id) {
        setCurrentSession(data.session);
        if (
          msg.type === "session:status_changed" &&
          currentUser &&
          data.session.leader_id !== currentUser.id
        ) {
          if (
            data.session.status === "active" &&
            data.session.restaurant_name
          ) {
            showToast(
              `Ordering is now open for ${data.session.restaurant_name}!`,
              "info",
            );
          } else if (data.session.status === "locked") {
            showToast("Orders are now locked by the Round Leader.", "info");
          } else if (data.session.status === "completed") {
            showToast("Breakfast round has been closed.", "info");
          }
        }
      }
    },
  );

  const handleLogout = async () => {
    try {
      await api.logout().catch(() => {});
    } finally {
      realtime.disconnect();
      setAuthToken(null);
      setCurrentUser(null);
      setCurrentSession(null);
      setCurrentPage("dashboard");
      showToast("Signed out successfully", "info");
    }
  };

  const handleSelectOrderForEdit = (order) => {
    setEditingOrder(order);
    setCurrentPage("place-order");
  };

  const handleSelectSession = (session) => {
    setCurrentSession(session);
    refreshSessionsList();
  };

  const navigateToPage = (page, { overviewMode = "detail" } = {}) => {
    if (page !== "place-order" && editingOrder) {
      setEditingOrder(null);
    }
    if (page === "overview") {
      setOverviewViewMode(overviewMode);
    }
    setCurrentPage(page);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#090A0D] flex flex-col items-center justify-center gap-3">
        <img
          src="/logo.jpeg"
          alt="Breakfast Tracker logo"
          className="w-14 h-14 rounded-2xl object-cover border border-white/10 shadow-lg"
        />
        <div className="w-8 h-8 border-3 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-semibold text-xs">
          Checking Google session...
        </p>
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

  const PAGE_TITLES = {
    dashboard: "Overview",
    overview: "Order Overview",
    "place-order": "Place Order",
    profile: "My Statistics",
    restaurants: "Restaurants",
    history: "History",
    members: "Members",
    settings: "Settings",
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#090A0D] text-zinc-100 overflow-x-clip">
      <Toast toasts={toasts} removeToast={removeToast} />

      <Sidebar
        currentPage={currentPage}
        setCurrentPage={(page, options) =>
          navigateToPage(page, options || { overviewMode: "index" })
        }
        onOpenOverviewDetail={() => navigateToPage("overview", { overviewMode: "detail" })}
        currentSession={currentSession}
        appSettings={appSettings}
        currentUser={currentUser}
        wsStatus={wsStatus}
        onLogout={handleLogout}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <main className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8">
        {/* Desktop Top Header Bar (Matching Bento Reference) */}
        <div className="hidden lg:flex no-print items-center justify-between gap-4 max-w-7xl mx-auto mb-6">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {PAGE_TITLES[currentPage] || "Overview"}
            </h1>
            {appSettings?.current_cycle?.range_label && (
              <button
                type="button"
                onClick={() => navigateToPage("settings")}
                className="px-3 py-1 rounded-full bg-[#14171D] hover:bg-[#1C2029] border border-white/[0.08] text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
                title="Change salary / month cycle start day"
              >
                Cycle: {appSettings.current_cycle.range_label} (Day {appSettings.month_start_day || 26})
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateToPage("profile")}
              className="flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-[#14171D] hover:bg-[#1B1F27] border border-white/[0.08] transition-colors text-left"
              title="Open My Statistics"
            >
              {currentUser.avatar_url ? (
                <img
                  src={currentUser.avatar_url}
                  alt={currentUser.name}
                  className="w-7 h-7 rounded-full object-cover border border-white/15"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#6897FF] text-white font-bold text-xs flex items-center justify-center">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="leading-tight">
                <p className="text-xs font-bold text-white">{currentUser.name}</p>
                <p className="text-[10px] text-zinc-400">{currentUser.email || "Google Account"}</p>
              </div>
            </button>

            <span
              className={`w-9 h-9 rounded-full bg-[#14171D] border border-white/[0.08] flex items-center justify-center ${
                wsStatus === "connected" ? "text-emerald-400" : "text-zinc-500"
              }`}
              title={wsStatus === "connected" ? "Live WebSocket Connected" : "Reconnecting..."}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wsStatus === "connected" ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
                }`}
              />
            </span>
          </div>
        </div>

        {appLoading ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
            <div className="w-12 h-12 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
            <p className="text-zinc-400 font-semibold text-sm">
              Loading breakfast round...
            </p>
          </div>
        ) : (
          <>
            {currentPage === "dashboard" && (
              <Dashboard
                currentSession={currentSession}
                sessions={allSessions}
                appSettings={appSettings}
                currentUser={currentUser}
                onSessionChange={handleSelectSession}
                setCurrentPage={navigateToPage}
                onSelectOrderForEdit={handleSelectOrderForEdit}
                showToast={showToast}
              />
            )}

            {currentPage === "place-order" && (
              <PlaceOrder
                currentSession={currentSession}
                currentUser={currentUser}
                editingOrder={editingOrder}
                setEditingOrder={setEditingOrder}
                setCurrentPage={navigateToPage}
                showToast={showToast}
              />
            )}

            {currentPage === "overview" && (
              <OrderOverview
                currentSession={currentSession}
                sessions={allSessions}
                appSettings={appSettings}
                viewMode={overviewViewMode}
                setViewMode={setOverviewViewMode}
                onRefreshSessions={refreshSessionsList}
                currentUser={currentUser}
                onSessionChange={handleSelectSession}
                onEditOrder={handleSelectOrderForEdit}
                setCurrentPage={navigateToPage}
                showToast={showToast}
              />
            )}

            {currentPage === "restaurants" && (
              <Restaurants showToast={showToast} />
            )}

            {currentPage === "history" && (
              <History
                onSelectSession={handleSelectSession}
                currentSession={currentSession}
                currentUser={currentUser}
                setCurrentPage={navigateToPage}
                showToast={showToast}
              />
            )}

            {currentPage === "members" && (
              <Members
                currentUser={currentUser}
                setCurrentPage={navigateToPage}
                showToast={showToast}
              />
            )}

            {currentPage === "profile" && (
              <MyProfile
                currentUser={currentUser}
                appSettings={appSettings}
                setCurrentPage={navigateToPage}
                onUserUpdated={(updated) =>
                  setCurrentUser((prev) => (prev ? { ...prev, ...updated } : updated))
                }
                showToast={showToast}
              />
            )}

            {currentPage === "settings" && (
              <Settings
                appSettings={appSettings}
                onSettingsUpdated={setAppSettings}
                currentUser={currentUser}
                setCurrentPage={navigateToPage}
                showToast={showToast}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
