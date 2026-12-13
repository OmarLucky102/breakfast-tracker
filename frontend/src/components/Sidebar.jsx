import React from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  UtensilsCrossed,
  History,
  Users,
  Menu,
  X,
  CheckCircle2,
  Lock,
  Vote,
  Calendar,
  LogOut,
  Wifi,
  UserCircle,
  Settings,
} from 'lucide-react';

export default function Sidebar({
  currentPage,
  setCurrentPage,
  onOpenOverviewDetail,
  currentSession,
  appSettings,
  currentUser,
  wsStatus,
  onLogout,
  mobileOpen,
  setMobileOpen,
}) {
  const monthStartDay = appSettings?.month_start_day || 26;

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'overview',
      label: 'Order Overview',
      icon: ClipboardList,
      badge:
        currentSession?.status === 'voting'
          ? 'Vote'
          : currentSession?.status === 'active'
            ? 'Live'
            : currentSession?.status === 'locked'
              ? 'Locked'
              : currentSession?.status === 'completed'
                ? 'Closed'
                : null,
    },
    { id: 'place-order', label: 'Place Order', icon: PlusCircle },
    { id: 'profile', label: 'My Statistics', icon: UserCircle },
    { id: 'restaurants', label: 'Restaurants', icon: UtensilsCrossed },
    { id: 'history', label: 'History', icon: History },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'settings', label: 'Settings', icon: Settings, badge: `D${monthStartDay}` },
  ];

  const handleNavClick = (pageId) => {
    setCurrentPage(pageId, pageId === 'overview' ? { overviewMode: 'index' } : undefined);
    setMobileOpen(false);
  };

  const handleFooterRoundAction = () => {
    if (currentSession?.status === 'completed' || !currentSession) {
      setCurrentPage('overview', { overviewMode: 'index' });
    } else if (onOpenOverviewDetail) {
      onOpenOverviewDetail();
    } else {
      setCurrentPage('overview', { overviewMode: 'detail' });
    }
    setMobileOpen(false);
  };

  return (
    <>
      <header className="lg:hidden no-print sticky top-0 z-30 flex items-center justify-between gap-2 px-3.5 sm:px-4 py-3 bg-[#0D0F12]/95 backdrop-blur border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo.jpeg"
            alt="Breakfast Tracker logo"
            className="w-9 h-9 rounded-xl object-cover border border-white/10 shadow-sm shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-bold text-white text-sm sm:text-base leading-tight truncate">
              Breakfast Tracker
            </h1>
            <p className="text-[11px] text-zinc-400 font-medium flex items-center gap-1.5 truncate">
              <span className="truncate">Morning Orders</span>
              {wsStatus === 'connected' && (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-bold shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Live
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {currentUser && (
            <button
              onClick={() => handleNavClick('profile')}
              className="p-1.5 rounded-xl bg-[#181A20] border border-white/10"
              title="My Statistics"
            >
              {currentUser.avatar_url ? (
                <img
                  src={currentUser.avatar_url}
                  alt={currentUser.name}
                  className="w-6 h-6 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#6897FF] text-white text-[11px] font-black flex items-center justify-center">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
              )}
            </button>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-xs transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`
        no-print fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:w-64 bg-[#0D0F12] border-r border-white/[0.08] flex flex-col justify-between overflow-y-auto
        transform transition-transform duration-200 ease-in-out
        lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:shrink-0
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
      `}
      >
        <div className="p-5 pb-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.jpeg"
              alt="Breakfast Tracker logo"
              className="w-10 h-10 rounded-2xl object-cover border border-white/10 shadow-sm shrink-0"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-base text-white tracking-tight">Breakfast</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#6897FF]/20 text-[#8BB2FF] border border-[#6897FF]/30">
                  OS
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
                Group Analytics &amp; Orders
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
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl font-semibold text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-white text-zinc-950 shadow-sm font-bold'
                    : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-zinc-950' : 'text-zinc-400'}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                      isActive
                        ? 'bg-zinc-900 text-white'
                        : item.badge === 'Vote'
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                          : item.badge === 'Locked'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                            : item.badge === 'Closed'
                              ? 'bg-white/10 text-zinc-300'
                              : item.badge.startsWith('D')
                                ? 'bg-white/[0.08] text-zinc-300'
                                : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer: Active Round Card & Sign Out */}
        <div className="p-3.5 space-y-2.5">
          <div className="p-3.5 rounded-2xl bg-[#14171D] border border-white/[0.08]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#6897FF]" /> Round
              </span>
              {currentSession?.status === 'voting' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 rounded-full">
                  <Vote className="w-3 h-3" />
                  Voting
                </span>
              ) : currentSession?.status === 'active' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Open
                </span>
              ) : currentSession?.status === 'locked' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/25 px-2 py-0.5 rounded-full">
                  <Lock className="w-3 h-3" />
                  Locked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-300 bg-white/10 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3 text-zinc-400" />
                  Closed
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-white truncate">
              {currentSession?.status === 'voting'
                ? 'Restaurant Poll Open'
                : currentSession?.restaurant_name || currentSession?.session_date || 'No round yet'}
            </p>
            {currentSession?.leader_name && (
              <p className="text-[10px] text-zinc-400 truncate mt-0.5">
                Lead: <span className="font-semibold text-zinc-200">{currentSession.leader_name}</span>
              </p>
            )}
            <div className="mt-2 flex items-center justify-between text-[10px]">
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  wsStatus === 'connected' ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              >
                <Wifi className="w-3 h-3" />
                {wsStatus === 'connected' ? 'Live Sync' : 'Reconnecting...'}
              </span>
            </div>
            <button
              onClick={handleFooterRoundAction}
              className="mt-2.5 w-full text-center text-xs font-bold py-2 px-2 bg-white/[0.06] hover:bg-white/[0.12] text-white rounded-xl transition-colors border border-white/[0.08]"
            >
              {currentSession?.status === 'completed' ? 'Rounds Index →' : 'Manage Round →'}
            </button>
          </div>

          {currentUser && (
            <button
              onClick={onLogout}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#14171D] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 text-zinc-400 hover:text-rose-300 text-xs font-bold transition-colors"
            >
              <span className="truncate">Sign Out</span>
              <LogOut className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
