import React, { useState, useEffect } from 'react';
import {
  Calendar,
  History as HistoryIcon,
  Eye,
  Plus,
  UtensilsCrossed,
  Crown,
  CheckCircle2,
  Lock,
  Vote,
} from 'lucide-react';
import api from '../services/api';
import StartRoundModal from '../components/StartRoundModal';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

export default function History({
  onSelectSession,
  currentSession,
  currentUser,
  setCurrentPage,
  showToast,
}) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionDetails, setSelectedSessionDetails] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [filter, setFilter] = useState('all');

  const loadSessions = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.getSessions();
      setSessions(res.data || []);
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Failed to load rounds index', 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  useRealtimeEvents(
    [
      'session:created',
      'session:updated',
      'session:status_changed',
      'order:created',
      'order:paid_updated',
      'order:deleted',
    ],
    () => {
      loadSessions({ silent: true });
    }
  );

  const handleViewSessionDetails = async (sessionId) => {
    try {
      const res = await api.getSessionOverview(sessionId);
      setSelectedSessionDetails(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load round details', 'error');
    }
  };

  const handleSwitchToSession = (session, targetPage = 'overview') => {
    onSelectSession(session);
    setCurrentPage(targetPage);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading breakfast rounds...</p>
      </div>
    );
  }

  const openRounds = sessions.filter((s) => s.status !== 'completed');
  const closedRounds = sessions.filter((s) => s.status === 'completed');

  const renderRoundCard = (sess) => {
    const isCurrent = currentSession?.id === sess.id;
    const isVoting = sess.status === 'voting';
    const isActive = sess.status === 'active';
    const isLocked = sess.status === 'locked';
    const isClosed = sess.status === 'completed';

    return (
      <div
        key={sess.id}
        className={`bg-[#121418] rounded-[24px] p-5 border transition-all flex flex-col justify-between space-y-4 ${
          isCurrent
            ? 'border-[#6897FF] ring-1 ring-[#6897FF]/30'
            : 'border-white/[0.08] hover:border-white/20'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-zinc-300">
              <Calendar className="w-3.5 h-3.5 text-[#6897FF]" />
              {sess.session_date}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                isVoting
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                  : isActive
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                    : isLocked
                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                      : 'bg-white/10 text-zinc-300'
              }`}
            >
              {isVoting ? (
                <>
                  <Vote className="w-3 h-3" /> Voting
                </>
              ) : isActive ? (
                '● Open'
              ) : isLocked ? (
                <>
                  <Lock className="w-3 h-3" /> Locked
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3 h-3" /> Closed
                </>
              )}
            </span>
          </div>

          <div className="mt-2.5 space-y-1">
            <p className="text-sm font-black text-white flex items-center gap-1.5">
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#6897FF] shrink-0" />
              {isVoting
                ? 'Restaurant Poll Open'
                : sess.restaurant_name || 'Custom Breakfast Round'}
            </p>
            {sess.leader_name && (
              <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Lead: <span className="font-semibold text-zinc-200">{sess.leader_name}</span>
              </p>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#191C22] border border-white/[0.06]">
              <span className="text-[10px] font-bold text-zinc-500 uppercase">Total</span>
              <p className="text-base font-black text-white mt-0.5 tabular-nums">
                {sess.total_expenses}{' '}
                <span className="text-[10px] font-bold text-[#6897FF]">EGP</span>
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#191C22] border border-white/[0.06]">
              <span className="text-[10px] font-bold text-zinc-500 uppercase">Paid</span>
              <p className="text-base font-black text-white mt-0.5 tabular-nums">
                {sess.paid_count || 0}/{sess.orders_count}{' '}
                <span className="text-xs font-normal text-zinc-400">orders</span>
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs text-zinc-500 font-medium">
            {sess.orders_count} orders • {sess.total_items_count} items • Delivery{' '}
            {sess.delivery_fee || 0} EGP
          </p>
        </div>

        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleViewSessionDetails(sess.id)}
            className="px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" /> Quick View
          </button>
          <div className="flex items-center gap-1.5">
            {isActive && (
              <button
                type="button"
                onClick={() => handleSwitchToSession(sess, 'place-order')}
                className="px-2.5 py-1.5 text-xs font-bold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 rounded-lg transition-colors"
              >
                Order
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSwitchToSession(sess, 'overview')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                isClosed
                  ? 'text-zinc-200 bg-[#191C22] hover:bg-white hover:text-zinc-950 border border-white/10'
                  : 'text-white bg-[#6897FF] hover:bg-[#5484F5]'
              }`}
            >
              {isClosed ? 'View Receipt →' : 'Manage →'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
            <HistoryIcon className="w-7 h-7 text-[#6897FF]" />
            Breakfast Rounds History
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Browse all open breakfast rounds and closed round receipts in one place.
          </p>
        </div>

        {openRounds.length === 0 && (
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl text-xs font-extrabold transition-all self-start"
          >
            <Plus className="w-4 h-4" /> Open Breakfast Round
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 bg-[#121418] p-1.5 rounded-full border border-white/[0.08] w-fit">
        {[
          { id: 'all', label: `All Rounds (${sessions.length})` },
          { id: 'open', label: `Open Rounds (${openRounds.length})` },
          { id: 'closed', label: `Closed Rounds (${closedRounds.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
              filter === t.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(filter === 'all' || filter === 'open') && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white">Open Rounds</h2>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
              {openRounds.length}
            </span>
          </div>
          {openRounds.length === 0 ? (
            <div className="bg-[#121418] rounded-[24px] p-6 border border-dashed border-white/15 text-center space-y-2">
              <p className="text-sm font-bold text-zinc-400">No open breakfast rounds right now</p>
              <button
                onClick={() => setShowNewModal(true)}
                className="px-4 py-2 bg-[#6897FF] hover:bg-[#5484F5] text-white rounded-xl text-xs font-bold"
              >
                + Open a New Round
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {openRounds.map(renderRoundCard)}
            </div>
          )}
        </div>
      )}

      {(filter === 'all' || filter === 'closed') && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white">Closed Rounds</h2>
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 text-xs font-bold">
              {closedRounds.length}
            </span>
          </div>
          {closedRounds.length === 0 ? (
            <div className="bg-[#121418] rounded-[24px] p-6 border border-dashed border-white/15 text-center text-xs text-zinc-500">
              No closed rounds yet. Completed rounds will appear here automatically.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {closedRounds.map(renderRoundCard)}
            </div>
          )}
        </div>
      )}

      {selectedSessionDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-[#121418] rounded-3xl p-4 sm:p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-white/[0.1] space-y-5">
            <div className="flex items-start justify-between pb-3 border-b border-white/[0.08]">
              <div>
                <span className="text-xs font-bold text-[#8BB2FF] uppercase tracking-wider">
                  {selectedSessionDetails.session.status === 'completed'
                    ? 'Closed Round Receipt'
                    : 'Open Round Details'}
                </span>
                <h3 className="text-xl font-black text-white">
                  {selectedSessionDetails.session.restaurant_name || 'Breakfast Round'} —{' '}
                  {selectedSessionDetails.session.session_date}
                </h3>
                <p className="text-xs text-zinc-400">
                  Lead: {selectedSessionDetails.session.leader_name || 'N/A'} • Status:{' '}
                  {selectedSessionDetails.session.status === 'completed'
                    ? 'CLOSED'
                    : selectedSessionDetails.session.status.toUpperCase()}{' '}
                  • Total: {selectedSessionDetails.summary.total_group_expenses} EGP
                </p>
              </div>
              <button
                onClick={() => setSelectedSessionDetails(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                Consolidated Food Items:
              </h4>
              <div className="rounded-xl border border-white/[0.08] overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[#191C22] text-zinc-400 font-bold border-b border-white/[0.08]">
                    <tr>
                      <th className="p-2.5">Food Item</th>
                      <th className="p-2.5 text-center">Total Quantity</th>
                      <th className="p-2.5 text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {selectedSessionDetails.consolidated_list.map((it) => (
                      <tr key={it.normalized_name}>
                        <td className="p-2.5 font-semibold text-white">{it.item_name}</td>
                        <td className="p-2.5 text-center font-bold text-[#8BB2FF]">
                          {it.total_quantity}
                        </td>
                        <td className="p-2.5 text-right font-bold text-white">{it.total_cost} EGP</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                Individual Member Orders:
              </h4>
              <div className="space-y-2">
                {selectedSessionDetails.orders.map((o) => (
                  <div
                    key={o.order_id}
                    className="p-3 rounded-xl bg-[#191C22] border border-white/[0.06] text-xs"
                  >
                    <div className="flex justify-between items-center font-bold">
                      <span className="text-white">
                        {o.member_name} {o.is_paid ? '✓ Paid' : ''}
                      </span>
                      <span className="text-[#8BB2FF]">
                        {o.final_total ?? o.total_price} EGP
                      </span>
                    </div>
                    <p className="text-zinc-400 mt-1">
                      {o.items.map((i) => `${i.quantity}x ${i.item_name}`).join(', ')}
                    </p>
                    {o.comment && (
                      <p className="text-amber-300 font-medium italic mt-1 text-[11px]">
                        Note: {o.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-white/[0.08]">
              <button
                onClick={() => setSelectedSessionDetails(null)}
                className="px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-white/[0.06] rounded-xl"
              >
                Close
              </button>
              <button
                onClick={() => {
                  handleSwitchToSession(selectedSessionDetails.session, 'overview');
                  setSelectedSessionDetails(null);
                }}
                className="px-4 py-2 text-xs font-bold text-zinc-950 bg-white hover:bg-zinc-200 rounded-xl"
              >
                Open Full Overview Page &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      <StartRoundModal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        currentUser={currentUser}
        showToast={showToast}
        onCreated={(newSess) => {
          onSelectSession(newSess);
          setCurrentPage(newSess.status === 'voting' ? 'dashboard' : 'overview');
        }}
      />
    </div>
  );
}
