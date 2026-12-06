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
  Layers
} from 'lucide-react';
import api from '../services/api';

export default function OrderOverview({ 
  currentSession, 
  onSessionChange, 
  onEditOrder, 
  setCurrentPage, 
  showToast 
}) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [checkedItems, setCheckedItems] = useState({});
  const [error, setError] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [deletingOrderId, setDeletingOrderId] = useState(null);

  // New session modal / quick create
  const [showNewSessionModal, setShowNewSessionModal] = useState(false);
  const [newSessionDate, setNewSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [creatingSession, setCreatingSession] = useState(false);

  const fetchOverview = async (sessionId) => {
    if (!sessionId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await api.getSessionOverview(sessionId);
      setOverview(res.data);
    } catch (err) {
      console.error('Failed to load overview:', err);
      setError(err.message || 'Failed to load session overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentSession?.id) {
      fetchOverview(currentSession.id);
    }
  }, [currentSession?.id]);

  const toggleCheckItem = (name) => {
    setCheckedItems((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };

  const handleToggleSessionStatus = async () => {
    if (!overview?.session?.id) return;
    const isCurrentlyActive = overview.session.status === 'active';
    const nextStatus = isCurrentlyActive ? 'completed' : 'active';

    try {
      setCompleting(true);
      const res = await api.updateSessionStatus(overview.session.id, nextStatus);
      showToast(
        nextStatus === 'completed'
          ? 'Session marked as completed! Orders are now read-only.'
          : 'Session reopened for ordering.',
        'success'
      );
      onSessionChange(res.data);
      fetchOverview(res.data.id);
    } catch (err) {
      showToast(err.message || 'Failed to update session status', 'error');
    } finally {
      setCompleting(false);
    }
  };

  const handleDeleteOrder = async (orderId, memberName) => {
    if (!window.confirm(`Are you sure you want to remove ${memberName}'s order?`)) {
      return;
    }

    try {
      setDeletingOrderId(orderId);
      await api.deleteOrder(orderId);
      showToast(`Order for ${memberName} removed successfully`, 'success');
      fetchOverview(overview.session.id);
    } catch (err) {
      showToast(err.message || 'Failed to delete order', 'error');
    } finally {
      setDeletingOrderId(null);
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    try {
      setCreatingSession(true);
      const res = await api.createSession(newSessionDate);
      showToast(`Session for ${newSessionDate} is ready!`, 'success');
      setShowNewSessionModal(false);
      onSessionChange(res.data);
      fetchOverview(res.data.id);
    } catch (err) {
      showToast(err.message || 'Failed to create session', 'error');
    } finally {
      setCreatingSession(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-stone-500 font-medium text-sm">Loading Order Manager Overview...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-rose-900">Unable to load session</h3>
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

  const { session, orders, consolidated_list: consolidatedList, summary } = overview;
  const isSessionActive = session.status === 'active';

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Printable Header (Visible only when printing) */}
      <div className="hidden print-only mb-6 border-b pb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">🍳 Breakfast Tracker – Order Summary</h1>
            <p className="text-sm text-gray-600">Date: {session.session_date} | Status: {session.status.toUpperCase()}</p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold">Total: {summary.total_group_expenses} EGP</p>
            <p className="text-xs text-gray-500">{orders.length} orders • {summary.total_items_count} items</p>
          </div>
        </div>
      </div>

      {/* Main Order Manager Control Bar */}
      <div className="no-print bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                <ChefHat className="w-4 h-4" />
              </div>
              <h1 className="text-2xl font-black text-stone-900 tracking-tight">
                Order Overview & Manager Dashboard
              </h1>
            </div>
            <p className="text-stone-500 text-xs sm:text-sm">
              Consolidated shopping list and individual member breakdowns for the breakfast coordinator.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Print Button */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition-all shadow-2xs"
              title="Print Order Summary"
            >
              <Printer className="w-4 h-4 text-stone-600" />
              <span>Print Order Sheet</span>
            </button>

            {/* Toggle Complete / Reopen */}
            <button
              onClick={handleToggleSessionStatus}
              disabled={completing}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                isSessionActive
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
              }`}
            >
              {isSessionActive ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {completing ? 'Updating...' : 'Mark as Completed'}
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  {completing ? 'Updating...' : 'Reopen Session'}
                </>
              )}
            </button>

            {/* New Session Button */}
            <button
              onClick={() => setShowNewSessionModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New Session</span>
            </button>
          </div>
        </div>

        {/* Session details banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 text-xs">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 font-bold text-stone-700">
              <Calendar className="w-4 h-4 text-amber-600" /> Session Date: {session.session_date}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
              isSessionActive
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-stone-100 text-stone-600 border border-stone-200'
            }`}>
              {isSessionActive ? '● Active Ordering' : 'Completed (Read-Only)'}
            </span>
          </div>

          {isSessionActive && (
            <button
              onClick={() => setCurrentPage('place-order')}
              className="text-amber-700 hover:text-amber-800 font-bold hover:underline"
            >
              + Place new member order &rarr;
            </button>
          )}
        </div>
      </div>

      {/* Group Summary Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Group Expenses */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Total Group Cost</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-stone-900">{summary.total_group_expenses}</span>
            <span className="text-sm font-bold text-amber-700">EGP</span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">To collect from {orders.length} members</p>
        </div>

        {/* Total Food Items */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Total Food Quantity</span>
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-stone-900">{summary.total_items_count}</span>
            <span className="text-sm font-medium text-stone-500">items</span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">{consolidatedList.length} distinct food items</p>
        </div>

        {/* Members Count */}
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Members Who Ordered</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-stone-900">{orders.length}</span>
            <span className="text-sm font-medium text-stone-500">friends</span>
          </div>
          <p className="mt-1 text-xs text-stone-400 font-medium">
            Avg {(orders.length > 0 ? (summary.total_group_expenses / orders.length).toFixed(0) : 0)} EGP / person
          </p>
        </div>
      </div>

      {/* SECTION 1: CONSOLIDATED FOOD SUMMARY / SHOPPING LIST (CRITICAL FEATURE) */}
      <div className="bg-white rounded-3xl p-6 border border-amber-200/80 shadow-sm space-y-4 print-break-inside-avoid">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black text-stone-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-amber-600" />
                Consolidated Shopping List
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                {consolidatedList.length} Items to Buy
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Exact combined quantities across all members so the order manager knows what to purchase at the restaurant.
            </p>
          </div>
          <div className="no-print text-xs text-stone-400 font-medium italic">
            Tip: Click rows to check off items while ordering
          </div>
        </div>

        {consolidatedList.length === 0 ? (
          <div className="text-center py-8 text-stone-400 text-sm">
            No items have been ordered yet for this session.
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
                      <td className="py-3 px-4 text-center no-print" onClick={(e) => e.stopPropagation()}>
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
                        <span className="w-2 h-2 rounded-full bg-amber-400"></span>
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
                <tr className="border-t-2 border-stone-200 font-black text-stone-900 bg-[#FAF5ED]/50">
                  <td className="py-3 px-4 no-print"></td>
                  <td className="py-3 px-4">Grand Total</td>
                  <td className="py-3 px-4 text-center text-amber-900 font-black">
                    {summary.total_items_count} items
                  </td>
                  <td className="py-3 px-4"></td>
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
            <h2 className="text-lg font-black text-stone-900">
              Individual Member Orders
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-700 text-xs font-bold">
              {orders.length}
            </span>
          </div>
          <span className="text-xs text-stone-500 font-medium">
            Each member's selected items, notes & bill
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-dashed border-stone-300 text-center space-y-3">
            <p className="text-stone-500 text-sm">No member orders have been submitted for this session yet.</p>
            {isSessionActive && (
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
                className="bg-white rounded-3xl p-5 border border-stone-200/80 shadow-sm hover:shadow-md transition-all space-y-4 print-break-inside-avoid flex flex-col justify-between"
              >
                {/* Member Card Header */}
                <div>
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-white font-black text-base flex items-center justify-center shadow-xs">
                        {order.member_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-extrabold text-stone-900 text-base">
                          {order.member_name}
                        </h3>
                        <p className="text-[11px] text-stone-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>

                    {/* Member Order Actions */}
                    <div className="no-print flex items-center gap-1">
                      {isSessionActive && (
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

                  {/* Food Items Table */}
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
                            <td className="py-2 text-right text-stone-500">{item.unit_price} EGP</td>
                            <td className="py-2 text-right font-bold text-stone-900">{item.total_price} EGP</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Special Comment / Instructions */}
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

                {/* Member Total Price Footer */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-500">
                    Total for {order.member_name}
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-stone-900">{order.total_price}</span>
                    <span className="text-xs font-bold text-amber-700">EGP</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal for creating a new session */}
      {showNewSessionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-stone-200 space-y-4">
            <h3 className="text-lg font-black text-stone-900">Start New Breakfast Session</h3>
            <p className="text-xs text-stone-500">
              Pick the date for the new breakfast session. A fresh order sheet will be created.
            </p>

            <form onSubmit={handleCreateSession} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Session Date
                </label>
                <input
                  type="date"
                  value={newSessionDate}
                  onChange={(e) => setNewSessionDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewSessionModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSession}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                >
                  {creatingSession ? 'Creating...' : 'Create Session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
