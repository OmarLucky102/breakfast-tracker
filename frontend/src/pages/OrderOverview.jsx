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
  Vote,
  ArrowLeft,
} from 'lucide-react';
import api from '../services/api';
import StartRoundModal from '../components/StartRoundModal';
import PollVotingCard from '../components/PollVotingCard';
import { buildWhatsAppSummary } from '../utils/whatsappFormatter';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';
import { getCurrentAndLastCycles } from '../utils/billingCycle';

export default function OrderOverview({
  currentSession,
  sessions = [],
  appSettings,
  viewMode = 'index',
  setViewMode,
  onRefreshSessions,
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
  const [tabFilter, setTabFilter] = useState('all');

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
    if (viewMode === 'index') {
      onRefreshSessions?.();
    }
  }, [viewMode]);

  useEffect(() => {
    if (currentSession?.id) {
      if (overview?.session?.id && overview.session.id !== currentSession.id) {
        setCheckedItems({});
      }
      fetchOverview(currentSession.id);
    } else {
      setLoading(false);
    }
  }, [currentSession?.id]);

  const handleOpenRoundDetails = (sess) => {
    if (overview?.session?.id !== sess.id) {
      setOverview(null);
      setCheckedItems({});
    }
    onSessionChange(sess);
    setViewMode?.('detail');
    fetchOverview(sess.id);
  };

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
      if (currentSession?.id && viewMode === 'detail') {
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

  const monthStartDay = appSettings?.month_start_day || 26;
  const cycleBounds =
    appSettings?.current_cycle || getCurrentAndLastCycles(new Date(), monthStartDay).current_cycle;
  const cycleRounds = sessions.filter(
    (s) =>
      s.session_date &&
      s.session_date >= cycleBounds.start_date &&
      s.session_date <= cycleBounds.end_date
  );
  const openRounds = sessions.filter((s) => s.status !== 'completed');
  const closedRounds = sessions.filter((s) => s.status === 'completed');
  const visibleSessions =
    tabFilter === 'cycle'
      ? cycleRounds
      : tabFilter === 'open'
        ? openRounds
        : tabFilter === 'closed'
          ? closedRounds
          : sessions;

  const formatRoundCode = (sess) => `BR-${String(sess.id).padStart(4, '0')}`;

  if (viewMode === 'index') {
    return (
      <div className="space-y-5 max-w-7xl mx-auto pb-16">
        {/* Top Page Header (Outside Card) with Index Title & New Round */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#6897FF] text-white flex items-center justify-center shadow-xs shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Breakfast Rounds Index
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#191C22] border border-white/[0.08] text-[11px] font-bold text-zinc-300 uppercase tracking-wider">
                  TOTAL {visibleSessions.length}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                Active cycle (Day {monthStartDay}):{' '}
                <strong className="text-zinc-200">{cycleBounds.range_label}</strong>. Select any round to view orders &amp; receipts.
              </p>
            </div>
          </div>

          {openRounds.length === 0 && (
            <button
              type="button"
              onClick={() => setShowNewRoundModal(true)}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold transition-all shadow-sm shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New Round</span>
            </button>
          )}
        </div>

        {/* Dark Bento Rounds Index Card */}
        <div className="bg-[#121418] rounded-[24px] border border-white/[0.08] overflow-hidden">
          <div className="p-3.5 sm:px-5 sm:py-3.5 border-b border-white/[0.08] bg-[#161920] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-[#1D2028] p-1 rounded-full w-full sm:w-auto border border-white/[0.06]">
              {[
                { id: 'all', label: `All (${sessions.length})` },
                { id: 'cycle', label: `This Cycle (${cycleRounds.length})` },
                { id: 'open', label: `Open (${openRounds.length})` },
                { id: 'closed', label: `Closed (${closedRounds.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTabFilter(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    tabFilter === t.id
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {visibleSessions.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-zinc-400 text-sm font-medium">
                No {tabFilter === 'all' ? '' : `${tabFilter} `}breakfast rounds found.
              </p>
              {openRounds.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowNewRoundModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#6897FF] hover:bg-[#5484F5] text-white text-xs font-bold"
                >
                  + Start Breakfast Round
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-white/[0.06]">
                {visibleSessions.map((sess) => {
                  const isVotingRow = sess.status === 'voting';
                  const isActiveRow = sess.status === 'active';
                  const isLockedRow = sess.status === 'locked';
                  const isClosedRow = sess.status === 'completed';

                  return (
                    <div
                      key={sess.id}
                      onClick={() => handleOpenRoundDetails(sess)}
                      className="p-4 space-y-3 hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-extrabold text-xs text-[#8BB2FF]">
                              {formatRoundCode(sess)}
                            </span>
                            {currentSession?.id === sess.id && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6897FF]/20 text-[#8BB2FF]">
                                Current
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-white text-sm mt-0.5 truncate">
                            {isVotingRow
                              ? 'Restaurant Poll Open'
                              : sess.restaurant_name || 'Custom Breakfast'}
                          </p>
                        </div>

                        {isVotingRow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                            Voting
                          </span>
                        ) : isActiveRow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            Open
                          </span>
                        ) : isLockedRow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/25 shrink-0">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10 text-zinc-300 shrink-0">
                            <CheckCircle2 className="w-3 h-3 text-zinc-400" />
                            Closed
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                        <span>
                          Lead: <strong className="text-zinc-200">{sess.leader_name || 'Unassigned'}</strong> •{' '}
                          {sess.session_date}
                        </span>
                        <span className="font-bold text-white tabular-nums">
                          {sess.total_expenses || 0} EGP{' '}
                          <span className="font-normal text-zinc-500">
                            ({sess.orders_count || 0} orders • {sess.paid_count || 0}/{sess.orders_count || 0} paid)
                          </span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {isVotingRow && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenRoundDetails(sess);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          >
                            <Vote className="w-3.5 h-3.5" />
                            Vote Now
                          </button>
                        )}
                        {isActiveRow && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSessionChange(sess);
                              setCurrentPage('place-order');
                            }}
                            className="flex-1 px-3 py-2 rounded-xl text-xs font-bold bg-[#6897FF] text-white text-center"
                          >
                            Place Order
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenRoundDetails(sess);
                          }}
                          className={`flex-1 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors text-center ${
                            isClosedRow
                              ? 'border-white/10 bg-[#191C22] text-zinc-200 hover:bg-white hover:text-zinc-950'
                              : 'border-white/15 bg-[#191C22] text-white hover:bg-white hover:text-zinc-950'
                          }`}
                        >
                          Details
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Index Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#161920] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      <th className="py-3.5 px-5">Round ID</th>
                      <th className="py-3.5 px-4">Restaurant</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Leader</th>
                      <th className="py-3.5 px-4">Orders &amp; Total</th>
                      <th className="py-3.5 px-4">Date</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-sm">
                    {visibleSessions.map((sess) => {
                      const isVotingRow = sess.status === 'voting';
                      const isActiveRow = sess.status === 'active';
                      const isLockedRow = sess.status === 'locked';

                      return (
                        <tr
                          key={sess.id}
                          onClick={() => handleOpenRoundDetails(sess)}
                          className="cursor-pointer hover:bg-white/[0.03] transition-colors group"
                        >
                          <td className="py-4 px-5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-extrabold text-xs sm:text-sm text-[#8BB2FF] group-hover:text-white transition-colors">
                                {formatRoundCode(sess)}
                              </span>
                              {currentSession?.id === sess.id && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6897FF]/20 text-[#8BB2FF]">
                                  Current
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-white">
                              {isVotingRow
                                ? 'Restaurant Poll Open'
                                : sess.restaurant_name || 'Custom Breakfast'}
                            </div>
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap">
                            {isVotingRow ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                Voting Open
                              </span>
                            ) : isActiveRow ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                Open
                              </span>
                            ) : isLockedRow ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/25">
                                <Lock className="w-3 h-3" />
                                Locked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-zinc-300">
                                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-400" />
                                Closed
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-4 text-xs font-semibold text-zinc-300 whitespace-nowrap">
                            {sess.leader_name || 'Unassigned'}
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap">
                            <div className="font-bold text-white text-xs tabular-nums">
                              {sess.total_expenses || 0} EGP
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {sess.orders_count || 0} orders • {sess.paid_count || 0}/
                              {sess.orders_count || 0} paid
                            </div>
                          </td>

                          <td className="py-4 px-4 text-xs font-medium text-zinc-400 whitespace-nowrap">
                            {sess.session_date}
                          </td>

                          <td className="py-4 px-5 whitespace-nowrap text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {isVotingRow && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenRoundDetails(sess);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-zinc-950 border border-amber-500/30 transition-colors"
                                >
                                  <Vote className="w-3 h-3" />
                                  Vote Now
                                </button>
                              )}
                              {isActiveRow && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSessionChange(sess);
                                    setCurrentPage('place-order');
                                  }}
                                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#6897FF]/15 hover:bg-[#6897FF] text-[#8BB2FF] hover:text-white border border-[#6897FF]/30 transition-colors"
                                >
                                  Place Order
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenRoundDetails(sess);
                                }}
                                className="px-3.5 py-1.5 rounded-full text-xs font-bold border border-white/15 bg-[#191C22] text-zinc-200 hover:bg-white hover:text-zinc-950 transition-colors"
                              >
                                Details
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <StartRoundModal
          isOpen={showNewRoundModal}
          onClose={() => setShowNewRoundModal(false)}
          currentUser={currentUser}
          showToast={showToast}
          onCreated={(newSess) => {
            onSessionChange(newSess);
            setViewMode?.('detail');
            fetchOverview(newSess.id);
          }}
        />
      </div>
    );
  }

  if (loading && !overview) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading Breakfast Order...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="p-6 max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => setViewMode?.('index')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Breakfast Rounds Index
        </button>
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-rose-200">Unable to load breakfast round</h3>
            <p className="text-rose-300/80 text-sm mt-1">{error || 'No session data found'}</p>
            <button
              onClick={() => fetchOverview(currentSession?.id)}
              className="mt-3 px-3 py-1.5 bg-rose-500 text-white rounded-lg text-xs font-semibold hover:bg-rose-600"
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
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Back to Index Navigation (Outside Card) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setViewMode?.('index')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#121418] border border-white/[0.08] hover:border-white/25 text-xs font-bold text-zinc-200 transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-[#6897FF]" />
            <span>Back to Breakfast Rounds Index</span>
          </button>

          <span className="font-mono text-xs font-extrabold text-zinc-500">
            {formatRoundCode(session)}
          </span>
        </div>

        {openRounds.length === 0 && (
          <button
            type="button"
            onClick={() => setShowNewRoundModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Round</span>
          </button>
        )}
      </div>

      {/* Printable Header */}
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

      {/* Closed Round Notice Banner */}
      {isCompleted && (
        <div className="no-print rounded-2xl p-4 bg-[#191C22] border border-white/[0.08] text-zinc-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">This Breakfast Round Is Closed</p>
              <p className="text-xs text-zinc-400">
                Completed &amp; read-only receipt. Return to the Breakfast Rounds Index to browse other rounds.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isRoundLeader && (
              <button
                type="button"
                onClick={() => handleSetStatus('active')}
                disabled={updatingStatus}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
              >
                Reopen Round
              </button>
            )}
            {openRounds.length === 0 && (
              <button
                type="button"
                onClick={() => setShowNewRoundModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#6897FF] hover:bg-[#5484F5] text-white text-xs font-extrabold transition-colors"
              >
                + New Round
              </button>
            )}
          </div>
        </div>
      )}

      {/* Round Leader Control Header */}
      <div className="no-print bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#6897FF] text-white flex items-center justify-center">
                <ChefHat className="w-4 h-4" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Order Overview &amp; Round Leader
              </h1>
            </div>
            <p className="text-zinc-400 text-xs sm:text-sm">
              Consolidated food quantities, delivery fee split, and member payment tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyWhatsApp}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all"
              title="Copy formatted summary for WhatsApp"
            >
              <Copy className="w-4 h-4" />
              <span>Copy WhatsApp</span>
            </button>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191C22] hover:bg-[#232730] text-zinc-200 border border-white/[0.08] text-xs font-bold transition-all"
            >
              <Printer className="w-4 h-4 text-zinc-400" />
              <span>Print Sheet</span>
            </button>

            {isRoundLeader && !isCompleted && !isVoting && (
              <button
                onClick={() => handleSetStatus(isActive ? 'locked' : 'active')}
                disabled={updatingStatus}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                  isActive
                    ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30'
                    : 'bg-[#6897FF]/15 hover:bg-[#6897FF]/25 text-[#8BB2FF] border-[#6897FF]/30'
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
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  !isCompleted
                    ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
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
          </div>
        </div>

        {/* Round Metadata + Leader Settings Bar */}
        <div className="pt-3 border-t border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex items-center gap-1.5 font-bold text-zinc-200">
              <Calendar className="w-4 h-4 text-[#6897FF]" /> {session.session_date}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                isVoting
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                  : isActive
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                    : isLocked
                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                      : 'bg-white/10 text-zinc-300'
              }`}
            >
              {isVoting
                ? '● Voting Open'
                : isActive
                  ? '● Active Ordering'
                  : isLocked
                    ? '🔒 Locked'
                    : 'Closed'}
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#191C22] border border-white/[0.08] text-zinc-200 font-bold">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              Lead: {session.leader_name || 'Unassigned'}
              {!isCompleted && currentUser && !session.leader_id && (
                <button
                  type="button"
                  onClick={() => handleUpdateRoundSettings({ leader_id: currentUser.id })}
                  className="ml-1 underline text-[#8BB2FF] hover:text-white font-extrabold"
                >
                  (Claim Lead)
                </button>
              )}
            </span>

            {session.leader_payment_info && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 font-bold">
                <CreditCard className="w-3.5 h-3.5" />
                {session.leader_payment_info}
              </span>
            )}

            {session.restaurant_phone && (
              <span className="inline-flex items-center gap-1 text-zinc-400 font-semibold">
                <Phone className="w-3.5 h-3.5 text-[#6897FF]" /> {session.restaurant_phone}
              </span>
            )}
          </div>

          {isRoundLeader && !isCompleted && !isVoting && (
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-0">
                <UtensilsCrossed className="w-3.5 h-3.5 text-[#6897FF] shrink-0" />
                <select
                  value={session.restaurant_id || ''}
                  disabled={savingRound}
                  onChange={(e) =>
                    handleUpdateRoundSettings({
                      restaurant_id: e.target.value ? parseInt(e.target.value, 10) : null,
                    })
                  }
                  className="w-full sm:w-auto min-w-0 px-2.5 py-1.5 rounded-xl border border-white/10 bg-[#191C22] font-bold text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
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
                className="w-full sm:w-auto px-2.5 py-1.5 rounded-xl border border-white/10 bg-[#191C22] font-bold text-xs text-white focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
              >
                <option value="equal">Split: Equal</option>
                <option value="proportional">Split: Proportional</option>
              </select>

              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#6897FF] shrink-0" />
                <span className="font-semibold text-zinc-400">Delivery:</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={deliveryFeeInput}
                  onChange={(e) => setDeliveryFeeInput(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-white/10 bg-[#191C22] text-white font-bold text-xs text-right"
                />
                <button
                  type="button"
                  disabled={savingRound}
                  onClick={() =>
                    handleUpdateRoundSettings({ delivery_fee: parseFloat(deliveryFeeInput) || 0 })
                  }
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-[11px] shrink-0"
                >
                  Apply Fee
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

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

      {((isActive && missingMembers.length > 0) || (isVoting && missingVoters.length > 0)) && (
        <div className="no-print p-4 rounded-2xl bg-[#121418] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-zinc-200">
              {isVoting
                ? `Waiting on ${missingVoters.length} votes:`
                : `Waiting on ${missingMembers.length} friends:`}
            </span>
            {(isVoting ? missingVoters : missingMembers).map((m) => (
              <span
                key={m.id}
                className="px-2.5 py-0.5 rounded-full bg-[#191C22] border border-white/[0.08] text-zinc-300 font-semibold"
              >
                {m.name}
              </span>
            ))}
          </div>
          {isActive && (
            <button
              onClick={() => setCurrentPage('place-order')}
              className="font-bold text-[#8BB2FF] hover:text-white shrink-0"
            >
              Place Order &rarr;
            </button>
          )}
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#121418] rounded-[22px] p-3.5 sm:p-5 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-zinc-400">
              Total Group Cost
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#6897FF]/15 text-[#8BB2FF] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {summary.total_group_expenses}
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#6897FF]">EGP</span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-zinc-400">
            Food {summary.total_food_expenses} + Delivery {summary.delivery_fee} EGP
          </p>
        </div>

        <div className="bg-[#121418] rounded-[22px] p-3.5 sm:p-5 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-zinc-400">
              Collected Cash
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-emerald-400 tabular-nums">
              {summary.collected_amount}
            </span>
            <span className="text-xs sm:text-sm font-bold text-zinc-500">
              / {summary.total_group_expenses} EGP
            </span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-zinc-400">
            {summary.paid_count} paid • {summary.remaining_amount} left
          </p>
        </div>

        <div className="bg-[#121418] rounded-[22px] p-3.5 sm:p-5 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-zinc-400">
              Total Food Qty
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {summary.total_items_count}
            </span>
            <span className="text-xs sm:text-sm font-medium text-zinc-400">items</span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-zinc-400">
            {consolidatedList.length} distinct dishes
          </p>
        </div>

        <div className="bg-[#121418] rounded-[22px] p-3.5 sm:p-5 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-zinc-400">
              Delivery ({summary.delivery_split_mode === 'proportional' ? 'Prop.' : 'Equal'})
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/10 text-zinc-200 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {summary.delivery_split_mode === 'proportional'
                ? `${summary.delivery_fee}`
                : `${summary.delivery_share_per_member}`}
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#6897FF]">
              {summary.delivery_split_mode === 'proportional' ? 'EGP total' : 'EGP / person'}
            </span>
          </div>
          <p className="mt-1 text-[11px] sm:text-xs text-zinc-400">
            Split across {orders.length} members
          </p>
        </div>
      </div>

      {/* SECTION 1: CONSOLIDATED SHOPPING LIST */}
      <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-4 print-break-inside-avoid">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg font-bold text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#6897FF]" />
                Consolidated Shopping List
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] text-xs font-bold">
                {consolidatedList.length} Items
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Combined dish quantities from {session.restaurant_name || 'all orders'}.
            </p>
          </div>
          <div className="no-print text-xs text-zinc-500 font-medium italic">
            Click rows to check off while ordering
          </div>
        </div>

        {consolidatedList.length === 0 ? (
          <div className="text-center py-8 text-zinc-500 text-sm">
            No items have been ordered yet for this round.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs uppercase tracking-wider text-zinc-400 bg-[#191C22]">
                  <th className="py-3 px-4 w-12 text-center no-print">Done</th>
                  <th className="py-3 px-4 font-bold">Food Item</th>
                  <th className="py-3 px-4 font-bold text-center">Total Qty</th>
                  <th className="py-3 px-4 font-bold text-right">Avg Price</th>
                  <th className="py-3 px-4 font-bold text-right">Combined Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {consolidatedList.map((item) => {
                  const isChecked = checkedItems[item.normalized_name];
                  return (
                    <tr
                      key={item.normalized_name}
                      onClick={() => toggleCheckItem(item.normalized_name)}
                      className={`cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-white/[0.02] text-zinc-500 line-through opacity-60'
                          : 'hover:bg-white/[0.03] text-zinc-200'
                      }`}
                    >
                      <td
                        className="py-3 px-4 text-center no-print"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => toggleCheckItem(item.normalized_name)}
                          className="text-zinc-400 hover:text-[#6897FF] transition-colors"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <Square className="w-5 h-5 text-zinc-600" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#6897FF]" />
                        {item.item_name}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] font-black text-sm">
                          {item.total_quantity}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-zinc-400 font-medium">
                        {item.avg_unit_price.toFixed(1)} EGP
                      </td>
                      <td className="py-3 px-4 text-right font-black text-white tabular-nums">
                        {item.total_cost} <span className="text-xs font-bold text-[#6897FF]">EGP</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-white/[0.08] text-xs text-zinc-400 bg-[#161920]">
                  <td className="py-2 px-4 no-print" />
                  <td className="py-2 px-4 font-semibold">Food Subtotal</td>
                  <td className="py-2 px-4 text-center font-bold">
                    {summary.total_items_count} items
                  </td>
                  <td className="py-2 px-4 text-right font-semibold">
                    Delivery: {summary.delivery_fee} EGP
                  </td>
                  <td className="py-2 px-4 text-right font-bold text-zinc-200">
                    {summary.total_food_expenses} EGP
                  </td>
                </tr>
                <tr className="border-t border-white/10 font-black text-white bg-[#191C22]">
                  <td className="py-3 px-4 no-print" />
                  <td className="py-3 px-4">Grand Total (Food + Delivery)</td>
                  <td className="py-3 px-4" />
                  <td className="py-3 px-4" />
                  <td className="py-3 px-4 text-right text-base text-[#8BB2FF] font-black">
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
            <h2 className="text-lg font-bold text-white">Individual Member Orders</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#191C22] border border-white/[0.08] text-zinc-300 text-xs font-bold">
              {orders.length}
            </span>
          </div>
          {isActive && (
            <button
              onClick={() => setCurrentPage('place-order')}
              className="no-print text-xs font-bold text-[#8BB2FF] hover:text-white"
            >
              + Add Member Order &rarr;
            </button>
          )}
        </div>

        {orders.length === 0 ? (
          <div className="bg-[#121418] rounded-[24px] p-10 border border-dashed border-white/15 text-center space-y-3">
            <p className="text-zinc-400 text-sm">
              {isVoting
                ? 'Voting is open — ordering starts as soon as the winning restaurant is picked.'
                : 'No member orders have been submitted for this round yet.'}
            </p>
            {isActive && (
              <button
                onClick={() => setCurrentPage('place-order')}
                className="px-4 py-2 bg-[#6897FF] hover:bg-[#5484F5] text-white rounded-xl text-xs font-bold"
              >
                + Submit An Order
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orders.map((order) => (
              <div
                key={order.order_id}
                className={`bg-[#121418] rounded-[24px] p-5 border transition-all space-y-4 print-break-inside-avoid flex flex-col justify-between ${
                  order.is_paid ? 'border-emerald-500/30' : 'border-white/[0.08]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2.5 pb-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-3 min-w-0">
                      {order.member_avatar_url ? (
                        <img
                          src={order.member_avatar_url}
                          alt={order.member_name}
                          className="w-10 h-10 rounded-2xl object-cover border border-white/15 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-2xl bg-[#6897FF] text-white font-black text-base flex items-center justify-center shrink-0">
                          {order.member_name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-bold text-white text-base truncate">
                          {order.member_name}
                        </h3>
                        <p className="text-[11px] text-zinc-500 flex items-center gap-1">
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
                              ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                              : 'bg-[#191C22] text-zinc-300 hover:bg-white hover:text-zinc-950 border border-white/10'
                          }`}
                        >
                          {order.is_paid ? '✓ Paid' : 'Mark Paid'}
                        </button>
                      )}
                      {!isCompleted && !isRoundLeader && (
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            order.is_paid
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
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
                            className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors"
                            title="Edit this order"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteOrder(order.order_id, order.member_name)}
                            disabled={deletingOrderId === order.order_id}
                            className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors disabled:opacity-40"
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
                        <tr className="text-zinc-500 text-[10px] uppercase font-bold border-b border-white/[0.06]">
                          <th className="py-1.5 text-left font-bold">Item</th>
                          <th className="py-1.5 text-center font-bold">Qty</th>
                          <th className="py-1.5 text-right font-bold">Price</th>
                          <th className="py-1.5 text-right font-bold">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.04]">
                        {order.items.map((item) => (
                          <tr key={item.id} className="text-zinc-300">
                            <td className="py-2 font-semibold text-white">{item.item_name}</td>
                            <td className="py-2 text-center font-bold text-[#8BB2FF]">
                              <span className="bg-[#6897FF]/15 px-2 py-0.5 rounded-md">
                                {item.quantity}
                              </span>
                            </td>
                            <td className="py-2 text-right text-zinc-400">{item.unit_price} EGP</td>
                            <td className="py-2 text-right font-bold text-white">
                              {item.total_price} EGP
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {order.comment ? (
                    <div className="mt-3 p-3 rounded-xl bg-[#191C22] border border-white/[0.06] text-xs text-amber-200 flex items-start gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">Instructions: </span>
                        <span>{order.comment}</span>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                  <div className="text-xs text-zinc-400">
                    <span className="font-semibold">Total for {order.member_name}</span>
                    {order.delivery_share > 0 && (
                      <span className="block text-[10px] text-zinc-500">
                        Food {order.food_total} + Delivery {order.delivery_share} EGP
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-white tabular-nums">
                      {order.final_total ?? order.total_price}
                    </span>
                    <span className="text-xs font-bold text-[#6897FF]">EGP</span>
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
