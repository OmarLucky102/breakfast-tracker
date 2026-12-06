import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  History as HistoryIcon, 
  TrendingUp, 
  Users, 
  ShoppingBag, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  ChevronRight,
  Eye,
  Plus
} from 'lucide-react';
import api from '../services/api';

export default function History({ 
  onSelectSession, 
  currentSession, 
  setCurrentPage, 
  showToast 
}) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionDetails, setSelectedSessionDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // New session modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const res = await api.getSessions();
      setSessions(res.data || []);
    } catch (err) {
      console.error('Failed to load sessions:', err);
      showToast(err.message || 'Failed to load session history', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleViewSessionDetails = async (sessionId) => {
    try {
      setDetailsLoading(true);
      const res = await api.getSessionOverview(sessionId);
      setSelectedSessionDetails(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load session details', 'error');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleSwitchToSession = (session) => {
    onSelectSession(session);
    setCurrentPage('overview');
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createSession(newDate);
      showToast(`Session for ${newDate} ready!`, 'success');
      setShowNewModal(false);
      onSelectSession(res.data);
      setCurrentPage('overview');
    } catch (err) {
      showToast(err.message || 'Failed to create session', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-stone-500 font-medium text-sm">Loading breakfast history...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight flex items-center gap-2.5">
            <HistoryIcon className="w-7 h-7 text-amber-600" />
            Breakfast Sessions History
          </h1>
          <p className="text-stone-500 text-sm mt-1">
            Review past breakfast dates, expenses, and full consolidated orders.
          </p>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" /> Start New Session
        </button>
      </div>

      {/* Sessions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sessions.map((sess) => {
          const isCurrent = currentSession?.id === sess.id;
          const isActive = sess.status === 'active';

          return (
            <div
              key={sess.id}
              className={`bg-white rounded-3xl p-5 border transition-all hover:shadow-md flex flex-col justify-between space-y-4 ${
                isCurrent 
                  ? 'border-amber-400 ring-2 ring-amber-400/20 shadow-sm' 
                  : 'border-stone-200/80 shadow-2xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" />
                    {sess.session_date}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-stone-100 text-stone-600 border border-stone-200'
                  }`}>
                    {isActive ? '● Active' : 'Completed'}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-100">
                    <span className="text-[10px] font-bold text-stone-400 uppercase">Expenses</span>
                    <p className="text-base font-black text-stone-900 mt-0.5">
                      {sess.total_expenses} <span className="text-[10px] font-bold text-amber-700">EGP</span>
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-100">
                    <span className="text-[10px] font-bold text-stone-400 uppercase">Participation</span>
                    <p className="text-base font-black text-stone-900 mt-0.5">
                      {sess.members_count} <span className="text-xs font-normal text-stone-500">friends</span>
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-stone-400 font-medium">
                  {sess.orders_count} orders • {sess.total_items_count} items ordered
                </p>
              </div>

              {/* Action buttons */}
              <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleViewSessionDetails(sess.id)}
                  className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:text-amber-800 hover:bg-stone-50 rounded-lg transition-colors flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> Quick View
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchToSession(sess)}
                  className="px-3.5 py-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors flex items-center gap-1"
                >
                  Open in Overview &rarr;
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick View Details Modal */}
      {selectedSessionDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-xl border border-stone-200 space-y-5">
            <div className="flex items-start justify-between pb-3 border-b border-stone-100">
              <div>
                <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">
                  Session Details
                </span>
                <h3 className="text-xl font-black text-stone-900">
                  {selectedSessionDetails.session.session_date}
                </h3>
                <p className="text-xs text-stone-500">
                  Status: {selectedSessionDetails.session.status.toUpperCase()} • Total: {selectedSessionDetails.summary.total_group_expenses} EGP
                </p>
              </div>
              <button
                onClick={() => setSelectedSessionDetails(null)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 text-lg font-bold"
              >
                &times;
              </button>
            </div>

            {/* Consolidated summary table */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                Consolidated Food Items:
              </h4>
              <div className="rounded-xl border border-stone-200 overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-stone-50 text-stone-500 font-bold border-b border-stone-200">
                    <tr>
                      <th className="p-2.5">Food Item</th>
                      <th className="p-2.5 text-center">Total Quantity</th>
                      <th className="p-2.5 text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {selectedSessionDetails.consolidated_list.map((it) => (
                      <tr key={it.normalized_name}>
                        <td className="p-2.5 font-semibold text-stone-800">{it.item_name}</td>
                        <td className="p-2.5 text-center font-bold text-amber-800">{it.total_quantity}</td>
                        <td className="p-2.5 text-right font-bold text-stone-900">{it.total_cost} EGP</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Member orders breakdown */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                Individual Member Orders:
              </h4>
              <div className="space-y-2">
                {selectedSessionDetails.orders.map((o) => (
                  <div key={o.order_id} className="p-3 rounded-xl bg-stone-50 border border-stone-100 text-xs">
                    <div className="flex justify-between items-center font-bold">
                      <span className="text-stone-900">{o.member_name}</span>
                      <span className="text-amber-800">{o.total_price} EGP</span>
                    </div>
                    <p className="text-stone-500 mt-1">
                      {o.items.map((i) => `${i.quantity}x ${i.item_name}`).join(', ')}
                    </p>
                    {o.comment && (
                      <p className="text-amber-900 font-medium italic mt-1 text-[11px]">
                        Note: {o.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-stone-100">
              <button
                onClick={() => setSelectedSessionDetails(null)}
                className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 rounded-xl"
              >
                Close
              </button>
              <button
                onClick={() => {
                  handleSwitchToSession(selectedSessionDetails.session);
                  setSelectedSessionDetails(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-xl shadow-xs"
              >
                Open Full Overview Page &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Session Dialog */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-xl border border-stone-200 space-y-4">
            <h3 className="text-lg font-black text-stone-900">New Breakfast Session</h3>
            <form onSubmit={handleCreateSession} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Choose Date
                </label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-bold shadow-xs hover:bg-amber-600"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
