import React from 'react';
import { 
  LayoutDashboard, 
  ClipboardList, 
  PlusCircle, 
  History, 
  Users, 
  Egg, 
  Menu, 
  X,
  Coffee,
  CheckCircle2,
  Calendar
} from 'lucide-react';

export default function Sidebar({ 
  currentPage, 
  setCurrentPage, 
  currentSession, 
  mobileOpen, 
  setMobileOpen 
}) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'overview', label: 'Order Overview', icon: ClipboardList, badge: currentSession?.status === 'active' ? 'Live' : null },
    { id: 'place-order', label: 'Place Order', icon: PlusCircle },
    { id: 'history', label: 'History', icon: History },
    { id: 'members', label: 'Members', icon: Users },
  ];

  const handleNavClick = (pageId) => {
    setCurrentPage(pageId);
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Top Header */}
      <header className="lg:hidden no-print sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#FAF5ED]/95 backdrop-blur border-b border-amber-200/60">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-sm shadow-amber-300">
            <Egg className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-stone-800 text-base leading-tight">Breakfast Tracker</h1>
            <p className="text-xs text-amber-800/70 font-medium">Friends Morning Orders</p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg text-stone-700 hover:bg-amber-100 transition-colors"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Backdrop for mobile */}
      {mobileOpen && (
        <div 
          className="lg:hidden fixed inset-0 z-40 bg-stone-900/40 backdrop-blur-sm transition-opacity"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`
        no-print fixed inset-y-0 left-0 z-50 w-64 bg-[#FAF5ED] border-r border-amber-200/70 flex flex-col justify-between
        transform transition-transform duration-200 ease-in-out
        lg:translate-x-0 lg:static lg:h-screen lg:shrink-0
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Brand Header */}
        <div className="p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-400 to-yellow-300 flex items-center justify-center text-white shadow-md shadow-amber-200">
              <Egg className="w-6 h-6 drop-shadow-sm" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg text-stone-900 tracking-tight">Breakfast</span>
                <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-amber-200 text-amber-900">Tracker</span>
              </div>
              <p className="text-xs text-stone-500 font-medium flex items-center gap-1 mt-0.5">
                <Coffee className="w-3 h-3 text-amber-600" /> Morning Orders Group
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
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
                  <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-stone-500 group-hover:text-amber-700'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isActive ? 'bg-amber-600 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Current Session Widget in Sidebar footer */}
        <div className="p-4 m-3 rounded-2xl bg-white border border-amber-200/80 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-amber-600" /> Session
            </span>
            {currentSession?.status === 'active' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5 text-stone-400" />
                Done
              </span>
            )}
          </div>
          <p className="text-xs font-bold text-stone-800">
            {currentSession?.session_date || 'No active session'}
          </p>
          <button
            onClick={() => handleNavClick('overview')}
            className="mt-2.5 w-full text-center text-xs font-semibold py-1.5 px-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg transition-colors border border-amber-200/60"
          >
            Manage Session →
          </button>
        </div>
      </aside>
    </>
  );
}
