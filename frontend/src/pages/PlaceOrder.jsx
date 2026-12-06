import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  ShoppingBag, 
  AlertCircle, 
  CheckCircle2, 
  ArrowLeft, 
  Info, 
  UserPlus,
  Sparkles,
  DollarSign
} from 'lucide-react';
import api from '../services/api';

const POPULAR_ITEMS = [
  { name: 'Foul', defaultPrice: 30 },
  { name: 'Taameya', defaultPrice: 5 },
  { name: 'Eggs', defaultPrice: 25 },
  { name: 'French Fries', defaultPrice: 20 },
  { name: 'Baba Ghanoush', defaultPrice: 25 },
  { name: 'Cheese', defaultPrice: 20 },
  { name: 'Pickles', defaultPrice: 10 },
  { name: 'Bread', defaultPrice: 5 },
];

export default function PlaceOrder({ 
  currentSession, 
  editingOrder, 
  setEditingOrder, 
  setCurrentPage, 
  showToast 
}) {
  const [members, setMembers] = useState([]);
  const [existingOrders, setExistingOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Form State
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [comment, setComment] = useState('');
  const [items, setItems] = useState([
    { item_name: 'Foul', quantity: 2, unit_price: 30 },
    { item_name: 'Taameya', quantity: 5, unit_price: 5 },
  ]);

  // Quick Member Add
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, [currentSession?.id]);

  useEffect(() => {
    if (editingOrder) {
      setSelectedMemberId(editingOrder.member_id.toString());
      setComment(editingOrder.comment || '');
      if (editingOrder.items && editingOrder.items.length > 0) {
        setItems(
          editingOrder.items.map((it) => ({
            item_name: it.item_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
          }))
        );
      }
    }
  }, [editingOrder]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [membersRes, sessionRes] = await Promise.all([
        api.getMembers(),
        currentSession?.id ? api.getSessionOverview(currentSession.id) : Promise.resolve({ data: { orders: [] } }),
      ]);

      const memberList = membersRes.data || [];
      setMembers(memberList);

      const currentOrders = sessionRes.data?.orders || [];
      setExistingOrders(currentOrders);

      // If not editing, default to first available member who hasn't ordered
      if (!editingOrder && memberList.length > 0) {
        const orderedMemberIds = new Set(currentOrders.map((o) => o.member_id));
        const firstAvailable = memberList.find((m) => !orderedMemberIds.has(m.id));
        if (firstAvailable) {
          setSelectedMemberId(firstAvailable.id.toString());
        } else {
          setSelectedMemberId(memberList[0].id.toString());
        }
      }
    } catch (err) {
      console.error('Failed to load members:', err);
      showToast(err.message || 'Failed to load members', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = (presetName = '', presetPrice = 0) => {
    setItems((prev) => [
      ...prev,
      {
        item_name: presetName,
        quantity: 1,
        unit_price: presetPrice || 20,
      },
    ]);
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) {
      showToast('An order must contain at least one item', 'error');
      return;
    }
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleSelectPreset = (index, preset) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        item_name: preset.name,
        unit_price: preset.defaultPrice,
      };
      return updated;
    });
  };

  const handleQuickAddMember = async (e) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;

    try {
      setAddingMember(true);
      const res = await api.createMember(newMemberName.trim());
      const newMember = res.data;
      setMembers((prev) => [...prev, newMember].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedMemberId(newMember.id.toString());
      setNewMemberName('');
      setShowAddMember(false);
      showToast(`Member "${newMember.name}" added successfully!`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to add member', 'error');
    } finally {
      setAddingMember(false);
    }
  };

  // Calculate live totals
  const orderTotal = items.reduce((sum, item) => {
    const qty = parseInt(item.quantity, 10) || 0;
    const price = parseFloat(item.unit_price) || 0;
    return sum + qty * price;
  }, 0);

  const totalItemsCount = items.reduce((sum, item) => {
    return sum + (parseInt(item.quantity, 10) || 0);
  }, 0);

  // Check if selected member already has an order in this active session
  const existingOrderForSelected = !editingOrder && selectedMemberId
    ? existingOrders.find((o) => o.member_id === parseInt(selectedMemberId, 10))
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedMemberId) {
      setFormError('Please select a member');
      return;
    }

    if (!currentSession?.id) {
      setFormError('No active session available to receive orders');
      return;
    }

    if (currentSession?.status === 'completed') {
      setFormError('This session is completed and read-only. Create a new session to place orders.');
      return;
    }

    // Validate items
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.item_name || !it.item_name.trim()) {
        setFormError(`Item #${i + 1} is missing a name`);
        return;
      }
      const qty = parseInt(it.quantity, 10);
      if (isNaN(qty) || qty <= 0) {
        setFormError(`Item "${it.item_name}" quantity must be greater than 0`);
        return;
      }
      const price = parseFloat(it.unit_price);
      if (isNaN(price) || price < 0) {
        setFormError(`Item "${it.item_name}" price cannot be negative`);
        return;
      }
    }

    try {
      setSubmitting(true);

      const orderPayload = {
        session_id: currentSession.id,
        member_id: parseInt(selectedMemberId, 10),
        comment: comment.trim(),
        items: items.map((it) => ({
          item_name: it.item_name.trim(),
          quantity: parseInt(it.quantity, 10),
          unit_price: parseFloat(it.unit_price),
        })),
      };

      if (editingOrder) {
        await api.updateOrder(editingOrder.id || editingOrder.order_id, orderPayload);
        showToast('Order updated successfully!', 'success');
        setEditingOrder(null);
      } else {
        await api.createOrder(orderPayload);
        showToast('Breakfast order submitted successfully!', 'success');
      }

      setCurrentPage('overview');
    } catch (err) {
      console.error('Order submission error:', err);
      setFormError(err.message || 'Failed to submit order');
      showToast(err.message || 'Failed to submit order', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-stone-500 font-medium text-sm">Loading order form...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <button
            onClick={() => {
              if (editingOrder) setEditingOrder(null);
              setCurrentPage('dashboard');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-amber-800 transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </button>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
            {editingOrder ? 'Edit Breakfast Order' : 'Place Breakfast Order'}
          </h1>
          <p className="text-stone-500 text-sm">
            {editingOrder 
              ? `Updating order for ${editingOrder.member_name}`
              : `Add food items, quantities, and instructions for ${currentSession?.session_date || 'today'}`}
          </p>
        </div>

        {editingOrder && (
          <button
            onClick={() => {
              setEditingOrder(null);
              setSelectedMemberId(members[0]?.id.toString() || '');
              setComment('');
              setItems([{ item_name: 'Foul', quantity: 1, unit_price: 30 }]);
            }}
            className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {formError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm font-semibold">{formError}</div>
        </div>
      )}

      {/* Main Order Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Member Selection */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-bold text-stone-900">
              Who is this order for? <span className="text-amber-600">*</span>
            </label>
            <button
              type="button"
              onClick={() => setShowAddMember(!showAddMember)}
              className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {showAddMember ? 'Close' : '+ Add New Friend'}
            </button>
          </div>

          {/* Quick add member input */}
          {showAddMember && (
            <div className="p-3.5 rounded-xl bg-[#FAF5ED] border border-amber-200 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Enter friend's name..."
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
              />
              <button
                type="button"
                onClick={handleQuickAddMember}
                disabled={addingMember || !newMemberName.trim()}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-sm shrink-0"
              >
                {addingMember ? 'Adding...' : 'Save Member'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={selectedMemberId}
              disabled={!!editingOrder}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all disabled:opacity-60"
            >
              <option value="" disabled>Select member name...</option>
              {members.map((m) => {
                const alreadyOrdered = !editingOrder && existingOrders.some((o) => o.member_id === m.id);
                return (
                  <option key={m.id} value={m.id}>
                    {m.name} {alreadyOrdered ? '(Already Ordered)' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Warning if member already placed an order */}
          {existingOrderForSelected && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold">
                  {existingOrderForSelected.member_name} already placed an order in this session ({existingOrderForSelected.total_price} EGP).
                </p>
                <p className="text-amber-800">
                  Each member can only have 1 order per breakfast session. You can edit their existing order instead.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOrder(existingOrderForSelected);
                  }}
                  className="mt-1 font-extrabold underline text-amber-950 hover:text-black"
                >
                  Click here to load & edit {existingOrderForSelected.member_name}'s order &rarr;
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Food Items */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-100">
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-amber-600" />
                Breakfast Items & Quantities <span className="text-amber-600">*</span>
              </h2>
              <p className="text-xs text-stone-500">Add any Egyptian breakfast dishes, specify quantity & unit price</p>
            </div>
            <span className="text-xs font-bold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
              {totalItemsCount} total items
            </span>
          </div>

          {/* Quick presets pills */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Quick Add Favorites:</span>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_ITEMS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleAddItem(preset.name, preset.defaultPrice)}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF5ED] hover:bg-amber-100/90 border border-amber-200/70 text-xs font-semibold text-stone-800 transition-colors flex items-center gap-1.5"
                >
                  <span>{preset.name}</span>
                  <span className="text-[10px] text-amber-700 font-bold">{preset.defaultPrice} EGP</span>
                </button>
              ))}
            </div>
          </div>

          {/* Food Items Table / Rows */}
          <div className="space-y-3 pt-2">
            {items.map((item, index) => {
              const lineTotal = (parseInt(item.quantity, 10) || 0) * (parseFloat(item.unit_price) || 0);

              return (
                <div
                  key={index}
                  className="p-3.5 rounded-xl bg-stone-50/70 border border-stone-200/80 hover:border-amber-200 transition-all flex flex-col md:flex-row md:items-center gap-3"
                >
                  {/* Item Name */}
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1 md:hidden">
                      Food Item
                    </label>
                    <input
                      type="text"
                      placeholder="Item name (e.g., Foul, Taameya)"
                      value={item.item_name}
                      onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 bg-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  {/* Quantity */}
                  <div className="w-full md:w-32">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1 md:hidden">
                      Quantity
                    </label>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => handleItemChange(index, 'quantity', Math.max(1, (parseInt(item.quantity, 10) || 1) - 1))}
                        className="w-8 h-9 rounded-l-lg bg-stone-200 hover:bg-stone-300 font-bold text-stone-700 flex items-center justify-center transition-colors"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                        className="w-full h-9 text-center border-y border-stone-200 bg-white font-bold text-sm focus:outline-none focus:ring-1 focus:ring-amber-500"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => handleItemChange(index, 'quantity', (parseInt(item.quantity, 10) || 0) + 1)}
                        className="w-8 h-9 rounded-r-lg bg-stone-200 hover:bg-stone-300 font-bold text-stone-700 flex items-center justify-center transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Unit Price */}
                  <div className="w-full md:w-32">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1 md:hidden">
                      Unit Price (EGP)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        placeholder="0.00"
                        value={item.unit_price}
                        onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                        className="w-full px-3 py-2 pr-10 rounded-lg border border-stone-200 bg-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-right"
                        required
                      />
                      <span className="absolute right-2.5 top-2.5 text-[10px] font-bold text-stone-400 pointer-events-none">
                        EGP
                      </span>
                    </div>
                  </div>

                  {/* Line Total */}
                  <div className="w-full md:w-28 text-right flex md:flex-col justify-between items-center md:items-end">
                    <span className="text-[11px] text-stone-400 font-medium md:hidden">Item Total</span>
                    <span className="text-sm font-black text-stone-900">
                      {lineTotal.toFixed(0)} <span className="text-[10px] text-amber-700">EGP</span>
                    </span>
                  </div>

                  {/* Delete Button */}
                  <div className="shrink-0 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      disabled={items.length <= 1}
                      className="p-2 text-stone-400 hover:text-rose-600 disabled:opacity-30 transition-colors rounded-lg hover:bg-rose-50"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleAddItem('', 20)}
            className="w-full py-2.5 px-4 rounded-xl border border-dashed border-amber-300 hover:border-amber-500 bg-[#FAF5ED]/50 hover:bg-[#FAF5ED] text-amber-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-amber-600" /> + Add Another Food Item
          </button>
        </div>

        {/* Step 3: Special Comments / Instructions */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-2">
          <label className="block text-sm font-bold text-stone-900">
            Special Instructions / Comments <span className="text-stone-400 font-normal">(Optional)</span>
          </label>
          <textarea
            rows="2"
            placeholder="e.g. Extra tahini please, warm bread, no spicy, well-done eggs..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all resize-none"
          ></textarea>
        </div>

        {/* Live Total and Submission Bar */}
        <div className="bg-gradient-to-r from-stone-900 to-stone-800 text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="text-xs text-stone-400 font-medium">Automatic Total</span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-amber-400">{orderTotal.toFixed(0)}</span>
              <span className="text-sm font-bold text-white">EGP</span>
              <span className="text-xs text-stone-400 ml-2">({totalItemsCount} items)</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || (existingOrderForSelected && !editingOrder)}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-black text-sm shadow-md transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
          >
            {submitting ? (
              'Submitting...'
            ) : editingOrder ? (
              'Update Order'
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-stone-950" />
                Submit Breakfast Order
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
