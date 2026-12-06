import React from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  UtensilsCrossed,
  History,
  Users,
  Egg,
  Menu,
  X,
  Coffee,
  CheckCircle2,
  Lock,
  Vote,
  Calendar,
  LogOut,
  Wifi,
} from 'lucide-react';

export default function Sidebar({
  currentPage,
  setCurrentPage,
  currentSession,
  currentUser,
  wsStatus,
  onLogout,
  mobileOpen,
  setMobileOpen,
}) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'overview',
      label: 'Order Overview',
      icon: ClipboardList,
      badge:
        currentSession?.status === 'voting'
          ? 'Voting'
          : currentSession?.status === 'active'
            ? 'Live'
            : currentSession?.status === 'locked'
              ? 'Locked'
              : null,
    },
    { id: 'place-order', label: 'Place Order', icon: PlusCircle },
    { id: 'restaurants', label: 'Restaurants', icon: UtensilsCrossed },
    { id: 'history', label: 'History', icon: History },
    { id: 'members', label: 'Members', icon: Users },
  ];

  const handleNavClick = (pageId) => {
    setCurrentPage(pageId);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="lg:hidden no-print sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#FAF5ED]/95 backdrop-blur border-b border-amber-200/60">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-sm shadow-amber-300">
            <Egg className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-stone-800 text-base leading-tight">Breakfast Tracker</h1>
            <p className="text-xs text-amber-800/70 font-medium flex items-center gap-1.5">
              <span>Friends Morning Orders</span>
              {wsStatus === 'connected' && (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> WS
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {currentUser && (
            <button
              onClick={onLogout}
              className="p-2 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-amber-100 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg text-stone-700 hover:bg-amber-100 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-stone-900/40 backdrop-blur-sm transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`
        no-print fixed inset-y-0 left-0 z-50 w-64 bg-[#FAF5ED] border-r border-amber-200/70 flex flex-col justify-between
        transform transition-transform duration-200 ease-in-out
        lg:translate-x-0 lg:static lg:h-screen lg:shrink-0
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
      `}
      >
        <div className="p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-400 to-yellow-300 flex items-center justify-center text-white shadow-md shadow-amber-200">
              <Egg className="w-6 h-6 drop-shadow-sm" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg text-stone-900 tracking-tight">Breakfast</span>
                <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-amber-200 text-amber-900">
                  Tracker
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium flex items-center gap-1 mt-0.5">
                <Coffee className="w-3 h-3 text-amber-600" /> Morning Orders Group
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-1 py-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-medium text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-amber-500 text-white shadow-sm shadow-amber-400/40 font-semibold'
                    : 'text-stone-700 hover:bg-amber-100/80 hover:text-stone-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-stone-500'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-amber-600 text-white'
                        : item.badge === 'Voting'
                          ? 'bg-amber-100 text-amber-900'
                          : item.badge === 'Locked'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 space-y-2.5">
          {currentUser && (
            <div className="p-3 rounded-2xl bg-white border border-amber-200/80 shadow-2xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {currentUser.avatar_url ? (
                  <img
                    src={currentUser.avatar_url}
                    alt={currentUser.name}
                    className="w-9 h-9 rounded-full object-cover border border-amber-200 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-400 to-orange-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-xs text-stone-900 truncate leading-tight">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-stone-400 truncate">
                    {currentUser.email || 'Google Account'}
                  </p>
                </div>
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-white border border-amber-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-600" /> Round
              </span>
              {currentSession?.status === 'voting' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  <Vote className="w-3 h-3" />
                  Voting
                </span>
              ) : currentSession?.status === 'active' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Open
                </span>
              ) : currentSession?.status === 'locked' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">
                  <Lock className="w-3 h-3" />
                  Locked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3 text-stone-400" />
                  Done
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-stone-800 truncate">
              {currentSession?.status === 'voting'
                ? 'Restaurant Poll Open'
                : currentSession?.restaurant_name || currentSession?.session_date || 'No round yet'}
            </p>
            {currentSession?.leader_name && (
              <p className="text-[10px] text-stone-500 truncate mt-0.5">
                Lead: <span className="font-semibold text-stone-700">{currentSession.leader_name}</span>
              </p>
            )}
            <div className="mt-2 flex items-center justify-between text-[10px]">
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  wsStatus === 'connected' ? 'text-emerald-700' : 'text-stone-400'
                }`}
              >
                <Wifi className="w-3 h-3" />
                {wsStatus === 'connected' ? 'Live WebSocket' : 'Reconnecting...'}
              </span>
            </div>
            <button
              onClick={() => handleNavClick('overview')}
              className="mt-2 w-full text-center text-xs font-semibold py-1.5 px-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg transition-colors border border-amber-200/60"
            >
              Manage Round →
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
