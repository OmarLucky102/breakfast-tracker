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
  AlertCircle,
  Sparkles,
  UtensilsCrossed,
  Crown,
  CheckCircle2,
  Phone,
  CreditCard,
} from 'lucide-react';
import api from '../services/api';
import StartRoundModal from '../components/StartRoundModal';
import PollVotingCard from '../components/PollVotingCard';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

export default function Dashboard({
  currentSession,
  currentUser,
  onSessionChange,
  setCurrentPage,
  onSelectOrderForEdit,
  showToast,
}) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState(null);
  const [showStartRound, setShowStartRound] = useState(false);

  const loadDashboardData = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError(null);

      const [membersRes, sessionRes] = await Promise.all([
        api.getMembers(),
        currentSession?.id ? Promise.resolve({ data: currentSession }) : api.getCurrentSession(),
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
      if (!silent) {
        setError(err.message || 'Failed to load dashboard data');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [currentSession?.id]);

  // Event-driven real-time sync via WebSockets (zero polling)
  useRealtimeEvents(
    [
      'order:created',
      'order:updated',
      'order:paid_updated',
      'order:deleted',
      'session:created',
      'session:updated',
      'session:status_changed',
      'vote:updated',
      'member:updated',
    ],
    () => {
      loadDashboardData({ silent: true });
    }
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-500 font-medium text-sm">Preparing today's breakfast dashboard...</p>
      </div>
    );
  }

  const session = overview?.session || currentSession || { session_date: 'Today', status: 'active' };
  const poll = overview?.poll || null;
  const summary = overview?.summary || {
    members_ordered_count: 0,
    total_items_count: 0,
    total_food_expenses: 0,
    delivery_fee: 0,
    delivery_share_per_member: 0,
    total_group_expenses: 0,
    individual_expenses: [],
  };
  const orders = overview?.orders || [];
  const consolidated = overview?.consolidated_list || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {error && (
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData()}
            className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold text-xs transition-colors shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white p-6 sm:p-8 shadow-lg shadow-amber-500/20">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold text-amber-100">
              <Sparkles className="w-3.5 h-3.5" /> Good Morning{currentUser ? `, ${currentUser.name}` : ''}!
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {session?.status === 'voting'
                ? 'Breakfast Poll: Vote for Restaurant'
                : session?.restaurant_name
                  ? `Breakfast Round: ${session.restaurant_name}`
                  : "Today's Breakfast Session"}
            </h1>
            <p className="text-amber-100/90 text-sm sm:text-base max-w-xl">
              {session?.status === 'voting'
                ? 'Vote for where to eat today! Once the Round Leader picks the winner, everyone can order from the menu.'
                : session?.restaurant_name
                  ? 'Pick dishes directly from the restaurant menu, add notes, and let the Round Leader handle the group bill.'
                  : 'Open a breakfast round with a restaurant (or start a group vote) to begin.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-medium text-amber-100">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> {session?.session_date || 'Today'}
              </span>
              {session?.leader_name && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1.5 font-bold text-white">
                    <Crown className="w-4 h-4 text-yellow-200" /> Lead: {session.leader_name}
                  </span>
                </>
              )}
              {session?.leader_payment_info && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white font-semibold">
                    <CreditCard className="w-3.5 h-3.5" /> {session.leader_payment_info}
                  </span>
                </>
              )}
              {session?.restaurant_phone && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {session.restaurant_phone}
                  </span>
                </>
              )}
              <span>•</span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                  session?.status === 'voting'
                    ? 'bg-yellow-300/30 text-yellow-100 border border-yellow-200/40'
                    : session?.status === 'active'
                      ? 'bg-emerald-400/30 text-emerald-100 border border-emerald-400/40'
                      : session?.status === 'locked'
                        ? 'bg-orange-900/40 text-orange-100 border border-orange-300/40'
                        : 'bg-stone-800/40 text-stone-200'
                }`}
              >
                {session?.status === 'voting'
                  ? '● Voting Open'
                  : session?.status === 'active'
                    ? '● Ordering Open'
                    : session?.status === 'locked'
                      ? 'Locked (Ordering at Restaurant)'
                      : 'Round Completed'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            {session?.status === 'active' && (
              <button
                onClick={() => setCurrentPage('place-order')}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-amber-900 font-bold text-sm shadow-md hover:bg-amber-50 transition-all"
              >
                <PlusCircle className="w-4 h-4 text-amber-600" />
                Place My Order
              </button>
            )}
            <button
              onClick={() => setShowStartRound(true)}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-900/40 hover:bg-amber-900/50 backdrop-blur-md text-white font-bold text-sm border border-white/20 transition-all"
            >
              <UtensilsCrossed className="w-4 h-4 text-amber-300" />
              Open Round
            </button>
            <button
              onClick={() => setCurrentPage('overview')}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-stone-900/30 hover:bg-stone-900/45 backdrop-blur-md text-white font-bold text-sm border border-white/20 transition-all"
            >
              <ClipboardList className="w-4 h-4 text-amber-300" />
              Overview
            </button>
          </div>
        </div>
      </div>

      {/* Live Voting Poll Card when round is in Voting Mode */}
      {session?.status === 'voting' && (
        <PollVotingCard
          session={session}
          poll={poll}
          currentUser={currentUser}
          showToast={showToast}
          onUpdated={(updatedSession) => {
            if (updatedSession) {
              onSessionChange?.(updatedSession);
            }
            loadDashboardData({ silent: true });
          }}
        />
      )}

      {/* Waiting On Friends Strip */}
      {session?.status === 'active' && summary.missing_members?.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#FAF5ED] border border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-amber-950">
              Waiting on {summary.missing_members.length} friends:
            </span>
            {summary.missing_members.map((m) => (
              <span
                key={m.id}
                className="px-2 py-0.5 rounded-full bg-white border border-amber-200/70 text-stone-700 font-semibold"
              >
                {m.name}
              </span>
            ))}
          </div>
          <button
            onClick={() => setCurrentPage('place-order')}
            className="font-bold text-amber-800 hover:underline"
          >
            Submit Order &rarr;
          </button>
        </div>
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Total Round Cost
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">
              {summary.total_group_expenses}
            </span>
            <span className="text-sm font-bold text-amber-700">EGP</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">
            {summary.delivery_fee > 0
              ? `Includes ${summary.delivery_fee} EGP delivery`
              : 'Food total for this round'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Orders Submitted
            </span>
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">
              {summary.members_ordered_count}
            </span>
            <span className="text-sm font-medium text-stone-400">/ {members.length} members</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">
            {members.length > 0
              ? `${Math.round((summary.members_ordered_count / members.length) * 100)}% participation`
              : 'Add members to start'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Food Items
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Egg className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-stone-900">{summary.total_items_count}</span>
            <span className="text-sm font-medium text-stone-500">items</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 font-medium">
            Across {consolidated.length} unique food types
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Group Members
            </span>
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
              onClick={() => setCurrentPage('restaurants')}
              className="text-amber-700 hover:underline font-semibold"
            >
              Browse restaurants &rarr;
            </button>
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-stone-900">Current Round Orders</h2>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                {orders.length}
              </span>
            </div>
            <button
              onClick={() => setCurrentPage('overview')}
              className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 group"
            >
              Round Leader View
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-dashed border-stone-300 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <Coffee className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-stone-800">
                {session?.status === 'voting'
                  ? 'Waiting for restaurant vote to finish'
                  : 'No orders submitted yet in this round'}
              </h3>
              <p className="text-stone-500 text-xs max-w-sm mx-auto">
                {session?.status === 'voting'
                  ? 'Cast your vote above! Once the winner is picked, you can select your breakfast items.'
                  : 'Pick your dishes from the restaurant menu and submit your breakfast order!'}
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
                      {order.member_avatar_url ? (
                        <img
                          src={order.member_avatar_url}
                          alt={order.member_name}
                          className="w-10 h-10 rounded-full object-cover border border-amber-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-400 to-orange-400 text-white font-black text-sm flex items-center justify-center shadow-sm shrink-0">
                          {order.member_name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-stone-900 text-base">{order.member_name}</h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              order.is_paid
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            {order.is_paid ? 'Paid' : 'Unpaid'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />{' '}
                          {new Date(order.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-black text-stone-900">
                        {order.final_total ?? order.total_price}{' '}
                        <span className="text-xs font-bold text-amber-700">EGP</span>
                      </div>
                      <span className="text-xs text-stone-500 font-medium">
                        {order.delivery_share > 0
                          ? `${order.food_total} + ${order.delivery_share} deliv.`
                          : `${order.items.reduce((acc, it) => acc + it.quantity, 0)} items`}
                      </span>
                    </div>
                  </div>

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

                  {session?.status === 'active' &&
                    (!session.leader_id ||
                      session.leader_id === currentUser?.id ||
                      order.member_id === currentUser?.id) && (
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

          <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm space-y-3">
            <h3 className="font-extrabold text-stone-900 text-sm">
              Member Bills {summary.delivery_fee > 0 ? '(incl. Delivery)' : ''}
            </h3>
            {session?.leader_payment_info && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/70 text-[11px] text-amber-950 font-medium">
                Send to <span className="font-bold">{session.leader_name}:</span>{' '}
                <span className="font-black">{session.leader_payment_info}</span>
              </div>
            )}
            {summary.individual_expenses.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-3">No expenses recorded yet</p>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {summary.individual_expenses.map((member) => (
                  <div key={member.member_id} className="py-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-stone-700">{member.member_name}</span>
                      {member.is_paid && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                    </div>
                    <span className="font-bold text-stone-900">{member.total_price} EGP</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <StartRoundModal
        isOpen={showStartRound}
        onClose={() => setShowStartRound(false)}
        currentUser={currentUser}
        showToast={showToast}
        onCreated={(newSess) => {
          onSessionChange?.(newSess);
          setCurrentPage(newSess.status === 'voting' ? 'dashboard' : 'overview');
        }}
      />
    </div>
  );
}
