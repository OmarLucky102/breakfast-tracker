import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  ClipboardList, 
  Users, 
  TrendingUp, 
  ShoppingBag, 
  Calendar, 
  ArrowRight, 
  Clock, 
  Coffee, 
  Egg, 
  CheckCircle2, 
  AlertCircle,
  Sparkles
} from 'lucide-react';
import api from '../services/api';

export default function Dashboard({ 
  currentSession, 
  setCurrentPage, 
  onSelectOrderForEdit,
  showToast 
}) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState(null);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load session and members
      const [membersRes, sessionRes] = await Promise.all([
        api.getMembers(),
        api.getCurrentSession(),
      ]);

      setMembers(membersRes.data || []);
      const session = sessionRes.data;

      if (session && session.id) {
        const overviewRes = await api.getSessionOverview(session.id);
        setOverview(overviewRes.data);
      } else {
        setOverview(null);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [currentSession?.id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-stone-500 font-medium text-sm">Preparing today's breakfast dashboard...</p>
      </div>
    );
  }

  // Prepare safe summary and session data
  const session = overview?.session || currentSession || { session_date: 'Today', status: 'active' };
  const summary = overview?.summary || {
    members_ordered_count: 0,
    total_items_count: 0,
    total_group_expenses: 0,
    individual_expenses: []
  };
  const orders = overview?.orders || [];
  const consolidated = overview?.consolidated_list || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Subtle Offline / Connection Notice if any */}
      {error && (
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={loadDashboardData}
            className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold text-xs transition-colors shrink-0"
          >
            Retry
          </button>
        </div>
      )}
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white p-6 sm:p-8 shadow-lg shadow-amber-500/20">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold text-amber-100">
              <Sparkles className="w-3.5 h-3.5" /> Good Morning! Breakfast is ready to order
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Today's Breakfast Session
            </h1>
            <p className="text-amber-100/90 text-sm sm:text-base max-w-xl">
              Coordinate breakfast with your group, place individual orders with custom requests, and keep track of everyone's expenses.
            </p>
            <div className="flex items-center gap-3 pt-2 text-xs font-medium text-amber-200">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> {session?.session_date || 'Today'}
              </span>
              <span>•</span>
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                session?.status === 'active'
                  ? 'bg-emerald-400/30 text-emerald-100 border border-emerald-400/40'
                  : 'bg-stone-800/40 text-stone-200'
              }`}>
                {session?.status === 'active' ? '● Ordering Open' : 'Session Completed'}
              </span>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
            {session?.status === 'active' && (
              <button
                onClick={() => setCurrentPage('place-order')}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-amber-900 font-bold text-sm shadow-md hover:bg-amber-50 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <PlusCircle className="w-4 h-4 text-amber-600" />
                Place My Order
              </button>
            )}
            <button
              onClick={() => setCurrentPage('overview')}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-amber-900/40 hover:bg-amber-900/50 backdrop-blur-md text-white font-bold text-sm border border-white/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <ClipboardList className="w-4 h-4 text-amber-300" />
              Order Overview
            </button>
          </div>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Expenses */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Total Expenses</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">{summary.total_group_expenses}</span>
            <span className="text-sm font-bold text-amber-700">EGP</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">Group total for this session</p>
        </div>

        {/* Orders Submitted */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Orders Submitted</span>
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">{summary.members_ordered_count}</span>
            <span className="text-sm font-medium text-stone-400">/ {members.length} members</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">
            {members.length > 0 
              ? `${Math.round((summary.members_ordered_count / members.length) * 100)}% participation`
              : 'Add members to start'}
          </p>
        </div>

        {/* Total Items */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Food Items</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Egg className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">{summary.total_items_count}</span>
            <span className="text-sm font-medium text-stone-500">items</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">Across {consolidated.length} unique food types</p>
        </div>

        {/* Total Group Members */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Group Members</span>
            <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">{members.length}</span>
            <span className="text-sm font-medium text-stone-500">friends</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">
            <button 
              onClick={() => setCurrentPage('members')} 
              className="text-amber-700 hover:underline font-semibold"
            >
              Manage group &rarr;
            </button>
          </p>
        </div>
      </div>

      {/* Main Grid: Orders & Consolidated Food Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Submitted Orders Preview */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-stone-900">Current Session Orders</h2>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                {orders.length}
              </span>
            </div>
            <button
              onClick={() => setCurrentPage('overview')}
              className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 group"
            >
              Order Manager View
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-dashed border-stone-300 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <Coffee className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-stone-800">No orders submitted yet today</h3>
              <p className="text-stone-500 text-xs max-w-sm mx-auto">
                Be the first to order breakfast! Select your favorite items and submit your order.
              </p>
              {session?.status === 'active' && (
                <button
                  onClick={() => setCurrentPage('place-order')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
                >
                  <PlusCircle className="w-4 h-4" /> Place First Order
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.order_id}
                  className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-sm hover:shadow transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-400 to-orange-400 text-white font-black text-sm flex items-center justify-center shadow-sm">
                        {order.member_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-stone-900 text-base">{order.member_name}</h3>
                        <p className="text-xs text-stone-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-black text-stone-900">
                        {order.total_price} <span className="text-xs font-bold text-amber-700">EGP</span>
                      </div>
                      <span className="text-xs text-stone-500 font-medium">
                        {order.items.reduce((acc, it) => acc + it.quantity, 0)} items
                      </span>
                    </div>
                  </div>

                  {/* Items summary */}
                  <div className="bg-[#FAF5ED]/80 rounded-xl p-3 border border-amber-200/40">
                    <div className="flex flex-wrap gap-2 text-xs">
                      {order.items.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200/70 font-medium text-stone-700 shadow-2xs"
                        >
                          <span className="font-bold text-amber-700">{item.quantity}×</span>
                          <span>{item.item_name}</span>
                          <span className="text-[10px] text-stone-400">({item.total_price} EGP)</span>
                        </span>
                      ))}
                    </div>
                    {order.comment && (
                      <p className="mt-2 text-xs text-amber-900 font-medium bg-amber-100/60 rounded-lg px-2.5 py-1.5 border border-amber-200/60">
                        <span className="font-bold">Note:</span> {order.comment}
                      </p>
                    )}
                  </div>

                  {/* Action */}
                  {session?.status === 'active' && (
                    <div className="flex justify-end pt-1">
                      <button
                        onClick={() => {
                          onSelectOrderForEdit(order);
                          setCurrentPage('place-order');
                        }}
                        className="text-xs font-semibold text-stone-600 hover:text-amber-800 transition-colors py-1 px-2 rounded-lg hover:bg-stone-50"
                      >
                        Edit this order
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Col: Quick Shopping List & Breakdown */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-stone-900 text-sm">Consolidated Food List</h3>
              </div>
              <button
                onClick={() => setCurrentPage('overview')}
                className="text-[11px] font-bold text-amber-700 hover:underline"
              >
                View Full
              </button>
            </div>

            {consolidated.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-4">
                No items ordered yet. Orders will be consolidated here automatically.
              </p>
            ) : (
              <div className="space-y-2">
                {consolidated.slice(0, 6).map((item) => (
                  <div 
                    key={item.normalized_name}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF5ED]/50 border border-amber-100/60 text-xs"
                  >
                    <span className="font-semibold text-stone-800">{item.item_name}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-black text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-md">
                        {item.total_quantity} qty
                      </span>
                      <span className="text-stone-500 font-medium w-16 text-right">
                        {item.total_cost} EGP
                      </span>
                    </div>
                  </div>
                ))}
                {consolidated.length > 6 && (
                  <p className="text-center text-[11px] text-stone-400 pt-1">
                    +{consolidated.length - 6} more food items
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Individual Member Contributions */}
          <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm space-y-3">
            <h3 className="font-extrabold text-stone-900 text-sm">Individual Member Expenses</h3>
            {summary.individual_expenses.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-3">No expenses recorded yet</p>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {summary.individual_expenses.map((member) => (
                  <div key={member.member_id} className="py-2 flex items-center justify-between">
                    <span className="font-medium text-stone-700">{member.member_name}</span>
                    <span className="font-bold text-stone-900">{member.total_price} EGP</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
