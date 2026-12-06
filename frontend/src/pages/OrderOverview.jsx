import React, { useState, useEffect } from 'react';
import {
  Printer,
  CheckCircle2,
  RotateCcw,
  ShoppingBag,
  Users,
  TrendingUp,
  Clock,
  Trash2,
  Edit3,
  MessageSquare,
  AlertCircle,
  PlusCircle,
  Calendar,
  ChefHat,
  CheckSquare,
  Square,
  Layers,
  Crown,
  UtensilsCrossed,
  Phone,
  Lock,
  Unlock,
  Truck,
  Wallet,
  Copy,
  CreditCard,
} from 'lucide-react';
import api from '../services/api';
import StartRoundModal from '../components/StartRoundModal';
import PollVotingCard from '../components/PollVotingCard';
import { buildWhatsAppSummary } from '../utils/whatsappFormatter';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

export default function OrderOverview({
  currentSession,
  currentUser,
  onSessionChange,
  onEditOrder,
  setCurrentPage,
  showToast,
}) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [checkedItems, setCheckedItems] = useState({});
  const [error, setError] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deletingOrderId, setDeletingOrderId] = useState(null);

  const [deliveryFeeInput, setDeliveryFeeInput] = useState('0');
  const [savingRound, setSavingRound] = useState(false);
  const [showNewRoundModal, setShowNewRoundModal] = useState(false);

  const fetchOverview = async (sessionId, { silent = false } = {}) => {
    if (!sessionId) return;
    try {
      if (!silent) setLoading(true);
      setError(null);
      const [ovRes, restRes] = await Promise.all([
        api.getSessionOverview(sessionId),
        api.getRestaurants(),
      ]);
      setOverview(ovRes.data);
      setRestaurants(restRes.data || []);
      setDeliveryFeeInput(String(ovRes.data?.session?.delivery_fee ?? 0));
    } catch (err) {
      if (!silent) {
        setError(err.message || 'Failed to load session overview');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (currentSession?.id) {
      fetchOverview(currentSession.id);
    }
  }, [currentSession?.id]);

  // Event-driven real-time sync via WebSockets
  useRealtimeEvents(
    [
      'order:created',
      'order:updated',
      'order:paid_updated',
      'order:deleted',
      'session:updated',
      'session:status_changed',
      'vote:updated',
      'restaurant:updated',
    ],
    () => {
      if (currentSession?.id) {
        fetchOverview(currentSession.id, { silent: true });
      }
    }
  );

  const toggleCheckItem = (name) => {
    setCheckedItems((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const handleSetStatus = async (nextStatus) => {
    if (!overview?.session?.id) return;
    try {
      setUpdatingStatus(true);
      const res = await api.updateSessionStatus(overview.session.id, nextStatus);
      showToast(res.message || 'Round status updated', 'success');
      onSessionChange(res.data);
      fetchOverview(res.data.id, { silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to update status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleUpdateRoundSettings = async (updates) => {
    if (!overview?.session?.id) return;
    try {
      setSavingRound(true);
      const res = await api.updateSessionRound(overview.session.id, updates);
      showToast(res.message || 'Round updated', 'success');
      onSessionChange(res.data);
      fetchOverview(res.data.id, { silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to update round settings', 'error');
    } finally {
      setSavingRound(false);
    }
  };

  const handleTogglePaid = async (order) => {
    try {
      const res = await api.updateOrderPaid(order.order_id, !order.is_paid);
      showToast(res.message, 'success');
      fetchOverview(overview.session.id, { silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to update payment status', 'error');
    }
  };

  const handleDeleteOrder = async (orderId, memberName) => {
    if (!window.confirm(`Are you sure you want to remove ${memberName}'s order?`)) return;
    try {
      setDeletingOrderId(orderId);
      await api.deleteOrder(orderId);
      showToast(`Order for ${memberName} removed`, 'success');
      fetchOverview(overview.session.id, { silent: true });
    } catch (err) {
      showToast(err.message || 'Failed to delete order', 'error');
    } finally {
      setDeletingOrderId(null);
    }
  };

  const handleCopyWhatsApp = async () => {
    if (!overview) return;
    const text = buildWhatsAppSummary({
      session: overview.session,
      consolidatedList: overview.consolidated_list,
      orders: overview.orders,
      summary: overview.summary,
    });

    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied order summary for WhatsApp!', 'success');
    } catch {
      showToast('Could not copy automatically. Please check clipboard permissions.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-500 font-medium text-sm">Loading Round Leader Overview...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-rose-900">Unable to load breakfast round</h3>
            <p className="text-rose-700 text-sm mt-1">{error || 'No session data found'}</p>
            <button
              onClick={() => fetchOverview(currentSession?.id)}
              className="mt-3 px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { session, poll, orders, consolidated_list: consolidatedList, summary } = overview;
  const isVoting = session.status === 'voting';
  const isActive = session.status === 'active';
  const isLocked = session.status === 'locked';
  const isCompleted = session.status === 'completed';
  const isRoundLeader = !session.leader_id || currentUser?.id === session.leader_id;
  const missingMembers = summary.missing_members || [];
  const missingVoters = summary.missing_voters || [];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      <div className="hidden print-only mb-6 border-b pb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">
              🍳 Breakfast Tracker – {session.restaurant_name || 'Order Summary'}
            </h1>
            <p className="text-sm text-gray-600">
              Date: {session.session_date} | Lead: {session.leader_name || 'N/A'} | Status:{' '}
              {session.status.toUpperCase()}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold">Total: {summary.total_group_expenses} EGP</p>
            <p className="text-xs text-gray-500">
              Food: {summary.total_food_expenses} EGP + Delivery: {summary.delivery_fee} EGP
            </p>
          </div>
        </div>
      </div>

      {/* Round Leader Control Header */}
      <div className="no-print bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                <ChefHat className="w-4 h-4" />
              </div>
              <h1 className="text-2xl font-black text-stone-900 tracking-tight">
                Order Overview &amp; Round Leader
              </h1>
            </div>
            <p className="text-stone-500 text-xs sm:text-sm">
              Consolidated food quantities, delivery fee split, and member payment tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyWhatsApp}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold transition-all"
              title="Copy formatted summary for WhatsApp"
            >
              <Copy className="w-4 h-4 text-emerald-700" />
              <span>Copy for WhatsApp</span>
            </button>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition-all"
            >
              <Printer className="w-4 h-4 text-stone-600" />
              <span>Print Sheet</span>
            </button>

            {isRoundLeader && !isCompleted && !isVoting && (
              <button
                onClick={() => handleSetStatus(isActive ? 'locked' : 'active')}
                disabled={updatingStatus}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-orange-100 hover:bg-orange-200 text-orange-900 border border-orange-300'
                    : 'bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-300'
                }`}
              >
                {isActive ? (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Lock Orders
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Unlock Ordering
                  </>
                )}
              </button>
            )}

            {isRoundLeader && !isVoting && (
              <button
                onClick={() => handleSetStatus(isCompleted ? 'active' : 'completed')}
                disabled={updatingStatus}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                  !isCompleted
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                }`}
              >
                {!isCompleted ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" /> Complete Round
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" /> Reopen Round
                  </>
                )}
              </button>
            )}

            <button
              onClick={() => setShowNewRoundModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New Round</span>
            </button>
          </div>
        </div>

        {/* Round Metadata + Leader Settings Bar */}
        <div className="pt-3 border-t border-stone-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 font-bold text-stone-700">
              <Calendar className="w-4 h-4 text-amber-600" /> {session.session_date}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                isVoting
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : isActive
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : isLocked
                      ? 'bg-orange-50 text-orange-800 border border-orange-200'
                      : 'bg-stone-100 text-stone-600 border border-stone-200'
              }`}
            >
              {isVoting
                ? '● Voting Open'
                : isActive
                  ? '● Active Ordering'
                  : isLocked
                    ? '🔒 Locked for Restaurant'
                    : 'Completed (Read-Only)'}
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-950 font-bold">
              <Crown className="w-3.5 h-3.5 text-amber-600" />
              Lead: {session.leader_name || 'Unassigned'}
              {!isCompleted && currentUser && !session.leader_id && (
                <button
                  type="button"
                  onClick={() => handleUpdateRoundSettings({ leader_id: currentUser.id })}
                  className="ml-1 underline text-amber-700 hover:text-amber-950 font-extrabold"
                >
                  (Claim Lead)
                </button>
              )}
            </span>

            {session.leader_payment_info && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
                <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                {session.leader_payment_info}
              </span>
            )}

            {session.restaurant_phone && (
              <span className="inline-flex items-center gap-1 text-stone-600 font-semibold">
                <Phone className="w-3.5 h-3.5 text-amber-600" /> {session.restaurant_phone}
              </span>
            )}
          </div>

          {isRoundLeader && !isCompleted && !isVoting && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
                <select
                  value={session.restaurant_id || ''}
                  disabled={savingRound}
                  onChange={(e) =>
                    handleUpdateRoundSettings({
                      restaurant_id: e.target.value ? parseInt(e.target.value, 10) : null,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50 font-bold text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="">Custom / No restaurant</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={session.delivery_split_mode || 'equal'}
                disabled={savingRound}
                onChange={(e) =>
                  handleUpdateRoundSettings({ delivery_split_mode: e.target.value })
                }
                className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50 font-bold text-xs text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                title="How to split delivery fee"
              >
                <option value="equal">Split: Equal</option>
                <option value="proportional">Split: Proportional</option>
              </select>

              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-amber-600" />
                <span className="font-semibold text-stone-500">Delivery:</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={deliveryFeeInput}
                  onChange={(e) => setDeliveryFeeInput(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-stone-200 font-bold text-xs text-right"
                />
                <button
                  type="button"
                  disabled={savingRound}
                  onClick={() =>
                    handleUpdateRoundSettings({ delivery_fee: parseFloat(deliveryFeeInput) || 0 })
                  }
                  className="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white font-bold text-[11px]"
                >
                  Apply Fee
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Voting Card if round is in Voting Mode */}
      {isVoting && (
        <PollVotingCard
          session={session}
          poll={poll}
          currentUser={currentUser}
          showToast={showToast}
          onUpdated={(updatedSession) => {
            if (updatedSession) {
              onSessionChange(updatedSession);
              fetchOverview(updatedSession.id, { silent: true });
            } else {
              fetchOverview(session.id, { silent: true });
            }
          }}
        />
      )}

      {/* Waiting On Members Reminder Banner */}
      {((isActive && missingMembers.length > 0) || (isVoting && missingVoters.length > 0)) && (
        <div className="no-print p-4 rounded-2xl bg-[#FAF5ED] border border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-amber-950">
              {isVoting
                ? `Waiting on ${missingVoters.length} votes:`
                : `Waiting on ${missingMembers.length} friends:`}
            </span>
            {(isVoting ? missingVoters : missingMembers).map((m) => (
              <span
                key={m.id}
                className="px-2 py-0.5 rounded-full bg-white border border-amber-200/70 text-stone-700 font-semibold"
              >
                {m.name}
              </span>
            ))}
          </div>
          {isActive && (
            <button
              onClick={() => setCurrentPage('place-order')}
              className="font-bold text-amber-800 hover:underline shrink-0"
            >
              Place Order &rarr;
            </button>
          )}
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Total Group Cost
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-stone-900">
              {summary.total_group_expenses}
            </span>
            <span className="text-sm font-bold text-amber-700">EGP</span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">
            Food {summary.total_food_expenses} + Delivery {summary.delivery_fee} EGP
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Collected Cash
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-emerald-700">
              {summary.collected_amount}
            </span>
            <span className="text-sm font-bold text-stone-400">
              / {summary.total_group_expenses} EGP
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">
            {summary.paid_count} paid • {summary.remaining_amount} EGP remaining
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Total Food Qty
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-stone-900">{summary.total_items_count}</span>
            <span className="text-sm font-medium text-stone-500">items</span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">
            {consolidatedList.length} distinct dishes
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Delivery ({summary.delivery_split_mode === 'proportional' ? 'Proportional' : 'Equal'})
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-stone-900">
              {summary.delivery_split_mode === 'proportional'
                ? `${summary.delivery_fee}`
                : `${summary.delivery_share_per_member}`}
            </span>
            <span className="text-sm font-bold text-amber-700">
              {summary.delivery_split_mode === 'proportional' ? 'EGP total' : 'EGP / person'}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">
            Split across {orders.length} members
          </p>
        </div>
      </div>

      {/* SECTION 1: CONSOLIDATED SHOPPING LIST */}
      <div className="bg-white rounded-3xl p-6 border border-amber-200/80 shadow-sm space-y-4 print-break-inside-avoid">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black text-stone-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-amber-600" />
                Consolidated Shopping List
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                {consolidatedList.length} Items to Order
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Combined dish quantities from {session.restaurant_name || 'all orders'} for the Round Leader.
            </p>
          </div>
          <div className="no-print text-xs text-stone-400 font-medium italic">
            Click rows to check off items while ordering
          </div>
        </div>

        {consolidatedList.length === 0 ? (
          <div className="text-center py-8 text-stone-400 text-sm">
            No items have been ordered yet for this round.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500 bg-stone-50/60">
                  <th className="py-3 px-4 w-12 text-center no-print">Done</th>
                  <th className="py-3 px-4 font-bold text-stone-800">Food Item</th>
                  <th className="py-3 px-4 font-bold text-amber-900 text-center">Total Quantity</th>
                  <th className="py-3 px-4 font-bold text-stone-700 text-right">Avg Unit Price</th>
                  <th className="py-3 px-4 font-bold text-stone-900 text-right">Combined Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {consolidatedList.map((item) => {
                  const isChecked = checkedItems[item.normalized_name];
                  return (
                    <tr
                      key={item.normalized_name}
                      onClick={() => toggleCheckItem(item.normalized_name)}
                      className={`cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-stone-50 text-stone-400 line-through opacity-75'
                          : 'hover:bg-amber-50/40 text-stone-800'
                      }`}
                    >
                      <td
                        className="py-3 px-4 text-center no-print"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => toggleCheckItem(item.normalized_name)}
                          className="text-stone-400 hover:text-amber-600 transition-colors"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-5 h-5 text-emerald-600" />
                          ) : (
                            <Square className="w-5 h-5 text-stone-300" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        {item.item_name}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black text-sm">
                          {item.total_quantity}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-stone-600 font-medium">
                        {item.avg_unit_price.toFixed(1)} EGP
                      </td>
                      <td className="py-3 px-4 text-right font-black text-stone-900">
                        {item.total_cost} <span className="text-xs font-bold text-amber-700">EGP</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-stone-200 text-xs text-stone-600 bg-stone-50/40">
                  <td className="py-2 px-4 no-print" />
                  <td className="py-2 px-4 font-semibold">Food Subtotal</td>
                  <td className="py-2 px-4 text-center font-bold">
                    {summary.total_items_count} items
                  </td>
                  <td className="py-2 px-4 text-right font-semibold">
                    Delivery: {summary.delivery_fee} EGP
                  </td>
                  <td className="py-2 px-4 text-right font-bold text-stone-800">
                    {summary.total_food_expenses} EGP
                  </td>
                </tr>
                <tr className="border-t-2 border-stone-200 font-black text-stone-900 bg-[#FAF5ED]/60">
                  <td className="py-3 px-4 no-print" />
                  <td className="py-3 px-4">Grand Total (Food + Delivery)</td>
                  <td className="py-3 px-4" />
                  <td className="py-3 px-4" />
                  <td className="py-3 px-4 text-right text-base text-amber-900 font-black">
                    {summary.total_group_expenses} EGP
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* SECTION 2: INDIVIDUAL MEMBER ORDER CARDS */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-stone-900">Individual Member Orders</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-700 text-xs font-bold">
              {orders.length}
            </span>
          </div>
          {isActive && (
            <button
              onClick={() => setCurrentPage('place-order')}
              className="no-print text-xs font-bold text-amber-700 hover:underline"
            >
              + Add Member Order &rarr;
            </button>
          )}
        </div>

        {orders.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-dashed border-stone-300 text-center space-y-3">
            <p className="text-stone-500 text-sm">
              {isVoting
                ? 'Voting is open — ordering starts as soon as the winning restaurant is picked.'
                : 'No member orders have been submitted for this round yet.'}
            </p>
            {isActive && (
              <button
                onClick={() => setCurrentPage('place-order')}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm"
              >
                + Submit An Order
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {orders.map((order) => (
              <div
                key={order.order_id}
                className={`bg-white rounded-3xl p-5 border shadow-sm hover:shadow-md transition-all space-y-4 print-break-inside-avoid flex flex-col justify-between ${
                  order.is_paid ? 'border-emerald-200/90' : 'border-stone-200/80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
                    <div className="flex items-center gap-3">
                      {order.member_avatar_url ? (
                        <img
                          src={order.member_avatar_url}
                          alt={order.member_name}
                          className="w-11 h-11 rounded-2xl object-cover border border-amber-200 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-white font-black text-base flex items-center justify-center shadow-xs shrink-0">
                          {order.member_name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h3 className="font-extrabold text-stone-900 text-base">
                          {order.member_name}
                        </h3>
                        <p className="text-[11px] text-stone-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(order.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="no-print flex items-center gap-1.5">
                      {!isCompleted && isRoundLeader && (
                        <button
                          type="button"
                          onClick={() => handleTogglePaid(order)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                            order.is_paid
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-stone-100 text-stone-600 hover:bg-amber-100 hover:text-amber-900'
                          }`}
                        >
                          {order.is_paid ? '✓ Paid' : 'Mark Paid'}
                        </button>
                      )}
                      {!isCompleted && !isRoundLeader && (
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            order.is_paid
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {order.is_paid ? '✓ Paid' : 'Unpaid'}
                        </span>
                      )}
                      {isActive && (isRoundLeader || order.member_id === currentUser?.id) && (
                        <>
                          <button
                            onClick={() => {
                              onEditOrder(order);
                              setCurrentPage('place-order');
                            }}
                            className="p-1.5 text-stone-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Edit this order"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteOrder(order.order_id, order.member_name)}
                            disabled={deletingOrderId === order.order_id}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-40"
                            title="Delete this order"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-stone-400 text-[10px] uppercase font-bold border-b border-stone-100">
                          <th className="py-1.5 text-left font-bold">Item</th>
                          <th className="py-1.5 text-center font-bold">Qty</th>
                          <th className="py-1.5 text-right font-bold">Price</th>
                          <th className="py-1.5 text-right font-bold">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-50">
                        {order.items.map((item) => (
                          <tr key={item.id} className="text-stone-700">
                            <td className="py-2 font-semibold text-stone-800">{item.item_name}</td>
                            <td className="py-2 text-center font-bold text-amber-800">
                              <span className="bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/50">
                                {item.quantity}
                              </span>
                            </td>
                            <td className="py-2 text-right text-stone-500">
                              {item.unit_price} EGP
                            </td>
                            <td className="py-2 text-right font-bold text-stone-900">
                              {item.total_price} EGP
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {order.comment ? (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50/90 border border-amber-200/60 text-xs text-amber-950 flex items-start gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Instructions: </span>
                        <span>{order.comment}</span>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                  <div className="text-xs text-stone-500">
                    <span className="font-semibold">Total for {order.member_name}</span>
                    {order.delivery_share > 0 && (
                      <span className="block text-[10px] text-stone-400">
                        Food {order.food_total} + Delivery {order.delivery_share} EGP
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-stone-900">
                      {order.final_total ?? order.total_price}
                    </span>
                    <span className="text-xs font-bold text-amber-700">EGP</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <StartRoundModal
        isOpen={showNewRoundModal}
        onClose={() => setShowNewRoundModal(false)}
        currentUser={currentUser}
        showToast={showToast}
        onCreated={(newSess) => {
          onSessionChange(newSess);
          fetchOverview(newSess.id);
        }}
      />
    </div>
  );
}
