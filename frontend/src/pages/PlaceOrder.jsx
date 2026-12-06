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
  UtensilsCrossed,
  Crown,
  Lock,
  RotateCcw,
  Vote,
} from 'lucide-react';
import api from '../services/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

const FALLBACK_POPULAR_ITEMS = [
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
  currentUser,
  editingOrder,
  setEditingOrder,
  setCurrentPage,
  showToast,
}) {
  const [members, setMembers] = useState([]);
  const [existingOrders, setExistingOrders] = useState([]);
  const [restaurantMenu, setRestaurantMenu] = useState([]);
  const [roundSession, setRoundSession] = useState(currentSession);
  const [lastOrder, setLastOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  const [selectedMemberId, setSelectedMemberId] = useState(
    currentUser ? currentUser.id.toString() : ''
  );
  const [orderForOther, setOrderForOther] = useState(false);
  const [comment, setComment] = useState('');
  const [items, setItems] = useState([]);

  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [membersRes, overviewRes] = await Promise.all([
        api.getMembers(),
        currentSession?.id
          ? api.getSessionOverview(currentSession.id)
          : Promise.resolve({ data: { orders: [], restaurant_menu: [] } }),
      ]);

      const memberList = membersRes.data || [];
      setMembers(memberList);

      const ovData = overviewRes.data || {};
      setRoundSession(ovData.session || currentSession);
      const currentOrders = ovData.orders || [];
      setExistingOrders(currentOrders);

      const menu = ovData.restaurant_menu || [];
      setRestaurantMenu(menu);

      if (!editingOrder) {
        if (currentUser) {
          setSelectedMemberId(currentUser.id.toString());
        } else if (memberList.length > 0) {
          const orderedIds = new Set(currentOrders.map((o) => o.member_id));
          const firstAvail = memberList.find((m) => !orderedIds.has(m.id));
          setSelectedMemberId((firstAvail || memberList[0]).id.toString());
        }

        if (items.length === 0) {
          if (menu.length > 0) {
            setItems([
              {
                menu_item_id: menu[0].id,
                item_name: menu[0].name,
                quantity: 1,
                unit_price: menu[0].price,
              },
            ]);
          } else {
            setItems([{ menu_item_id: null, item_name: 'Foul', quantity: 1, unit_price: 30 }]);
          }
        }
      }
    } catch (err) {
      showToast(err.message || 'Failed to load order data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [currentSession?.id]);

  // Real-time menu or round updates via WebSocket
  useRealtimeEvents(
    ['session:updated', 'session:status_changed', 'restaurant:updated', 'order:created', 'order:deleted'],
    () => {
      loadInitialData();
    }
  );

  // Fetch member's previous order for 1-click "Repeat My Last Order"
  useEffect(() => {
    if (!selectedMemberId || editingOrder) {
      setLastOrder(null);
      return;
    }

    api
      .getLastOrder(selectedMemberId, roundSession?.restaurant_id || null, roundSession?.id || null)
      .then((res) => {
        setLastOrder(res.data || null);
      })
      .catch(() => setLastOrder(null));
  }, [selectedMemberId, roundSession?.restaurant_id, roundSession?.id, editingOrder]);

  useEffect(() => {
    if (editingOrder) {
      setSelectedMemberId(editingOrder.member_id.toString());
      setComment(editingOrder.comment || '');
      if (editingOrder.items && editingOrder.items.length > 0) {
        setItems(
          editingOrder.items.map((it) => ({
            menu_item_id: it.menu_item_id || null,
            item_name: it.item_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
          }))
        );
      }
    } else if (currentUser) {
      setSelectedMemberId(currentUser.id.toString());
    }
  }, [editingOrder, currentUser]);

  const handleRepeatLastOrder = () => {
    if (!lastOrder || !lastOrder.items?.length) return;
    setItems(
      lastOrder.items.map((it) => ({
        menu_item_id: it.menu_item_id || null,
        item_name: it.item_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
      }))
    );
    if (lastOrder.comment) {
      setComment(lastOrder.comment);
    }
    showToast('Loaded your last order items!', 'success');
  };

  const handleAddFromMenu = (menuItem) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (it) =>
          (it.menu_item_id && it.menu_item_id === menuItem.id) ||
          it.item_name.trim().toLowerCase() === menuItem.name.trim().toLowerCase()
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: (parseInt(updated[existingIndex].quantity, 10) || 0) + 1,
        };
        return updated;
      }
      return [
        ...prev,
        {
          menu_item_id: menuItem.id,
          item_name: menuItem.name,
          quantity: 1,
          unit_price: menuItem.price,
        },
      ];
    });
  };

  const handleAddCustomItem = (presetName = '', presetPrice = 20) => {
    setItems((prev) => [
      ...prev,
      {
        menu_item_id: null,
        item_name: presetName,
        quantity: 1,
        unit_price: presetPrice,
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
      updated[index] = {
        ...updated[index],
        [field]: value,
        ...(field === 'item_name' ? { menu_item_id: null } : {}),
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
      showToast(`Member "${newMember.name}" added!`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to add member', 'error');
    } finally {
      setAddingMember(false);
    }
  };

  const orderTotal = items.reduce((sum, item) => {
    const qty = parseInt(item.quantity, 10) || 0;
    const price = parseFloat(item.unit_price) || 0;
    return sum + qty * price;
  }, 0);

  const totalItemsCount = items.reduce(
    (sum, item) => sum + (parseInt(item.quantity, 10) || 0),
    0
  );

  const existingOrderForSelected =
    !editingOrder && selectedMemberId
      ? existingOrders.find((o) => o.member_id === parseInt(selectedMemberId, 10))
      : null;

  const isVoting = roundSession?.status === 'voting';
  const isRoundBlocked =
    isVoting || roundSession?.status === 'locked' || roundSession?.status === 'completed';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedMemberId) {
      setFormError('Please select a member');
      return;
    }
    if (!roundSession?.id) {
      setFormError('No active breakfast round available');
      return;
    }
    if (isVoting) {
      setFormError('Restaurant voting is in progress. Vote first before placing orders!');
      return;
    }
    if (roundSession.status === 'locked') {
      setFormError('Ordering is locked by the Round Leader while sending the order.');
      return;
    }
    if (roundSession.status === 'completed') {
      setFormError('This session is completed and read-only.');
      return;
    }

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
        session_id: roundSession.id,
        member_id: parseInt(selectedMemberId, 10),
        comment: comment.trim(),
        items: items.map((it) => ({
          menu_item_id: it.menu_item_id || null,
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
        showToast('Breakfast order submitted!', 'success');
      }

      setCurrentPage('overview');
    } catch (err) {
      setFormError(err.message || 'Failed to submit order');
      showToast(err.message || 'Failed to submit order', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-500 font-medium text-sm">Loading breakfast menu...</p>
      </div>
    );
  }

  const groupedMenu = restaurantMenu.reduce((acc, item) => {
    const cat = item.category || 'Main';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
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
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            {roundSession?.restaurant_name && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                <UtensilsCrossed className="w-3 h-3" /> {roundSession.restaurant_name}
              </span>
            )}
            {roundSession?.leader_name && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 font-semibold">
                <Crown className="w-3 h-3 text-amber-600" /> Lead: {roundSession.leader_name}
              </span>
            )}
            <span>{roundSession?.session_date}</span>
          </div>
        </div>

        {editingOrder && (
          <button
            onClick={() => {
              setEditingOrder(null);
              setSelectedMemberId(currentUser ? currentUser.id.toString() : '');
              setComment('');
              setItems([{ menu_item_id: null, item_name: 'Foul', quantity: 1, unit_price: 30 }]);
            }}
            className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {isVoting && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Vote className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold">Restaurant voting is currently open!</p>
              <p className="text-amber-800">
                Cast your vote for today's restaurant first. Ordering unlocks once the Round Leader picks the winner.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage('dashboard')}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0"
          >
            Go Vote Now &rarr;
          </button>
        </div>
      )}

      {!isVoting && isRoundBlocked && (
        <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 text-orange-950 flex items-start gap-3">
          <Lock className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold">
              {roundSession?.status === 'locked'
                ? 'This breakfast round is currently locked by the Round Leader.'
                : 'This breakfast session is completed and read-only.'}
            </p>
            <p className="text-orange-800">
              New orders or edits cannot be submitted unless the Round Leader reopens ordering in Order Overview.
            </p>
          </div>
        </div>
      )}

      {formError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm font-semibold">{formError}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Member Selection */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-bold text-stone-900">
              Who is this order for? <span className="text-amber-600">*</span>
            </label>
            {(orderForOther || !currentUser) && (
              <button
                type="button"
                onClick={() => setShowAddMember(!showAddMember)}
                className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showAddMember ? 'Close' : '+ Add Friend'}
              </button>
            )}
          </div>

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

          {currentUser && !editingOrder && !orderForOther ? (
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-amber-50/80 border border-amber-200">
              <div className="flex items-center gap-3">
                {currentUser.avatar_url ? (
                  <img
                    src={currentUser.avatar_url}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full border border-amber-300 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-400 to-orange-400 text-white font-bold flex items-center justify-center shadow-xs">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="font-bold text-sm text-stone-900">
                    Ordering as <span className="text-amber-900 font-black">{currentUser.name}</span>
                  </p>
                  <p className="text-xs text-stone-500">{currentUser.email || 'Google Account'}</p>
                </div>
              </div>
              {(!roundSession?.leader_id || currentUser.id === roundSession.leader_id) && (
                <button
                  type="button"
                  onClick={() => setOrderForOther(true)}
                  className="text-xs font-bold text-amber-700 hover:text-amber-900 underline"
                >
                  Order for a friend
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={selectedMemberId}
                disabled={!!editingOrder}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-stone-50/50 text-stone-900 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all disabled:opacity-60"
              >
                <option value="" disabled>
                  Select member name...
                </option>
                {members.map((m) => {
                  const alreadyOrdered =
                    !editingOrder && existingOrders.some((o) => o.member_id === m.id);
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.id === currentUser?.id ? '(You)' : ''}{' '}
                      {alreadyOrdered ? '(Already Ordered)' : ''}
                    </option>
                  );
                })}
              </select>

              {currentUser && orderForOther && !editingOrder && (
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setOrderForOther(false);
                      setSelectedMemberId(currentUser.id.toString());
                    }}
                    className="text-xs font-bold text-stone-600 hover:text-amber-800 underline"
                  >
                    &larr; Switch back to {currentUser.name}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Repeat Last Order Button */}
          {lastOrder && !editingOrder && !existingOrderForSelected && (
            <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-emerald-950">
                <span className="font-bold">The Usual: </span>
                <span className="text-emerald-800">
                  {lastOrder.items.map((it) => `${it.quantity}× ${it.item_name}`).join(', ')}
                </span>
                {lastOrder.restaurant_name && (
                  <span className="text-[11px] text-emerald-700 ml-1">
                    ({lastOrder.restaurant_name})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleRepeatLastOrder}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Repeat My Last Order
              </button>
            </div>
          )}

          {existingOrderForSelected && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold">
                  {existingOrderForSelected.member_name} already placed an order in this round (
                  {existingOrderForSelected.food_total ?? existingOrderForSelected.total_price} EGP).
                </p>
                <button
                  type="button"
                  onClick={() => setEditingOrder(existingOrderForSelected)}
                  className="font-extrabold underline text-amber-950 hover:text-black"
                >
                  Load &amp; edit {existingOrderForSelected.member_name}'s order &rarr;
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Restaurant Menu Picker */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-100">
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-amber-600" />
                {roundSession?.restaurant_name
                  ? `${roundSession.restaurant_name} Menu`
                  : 'Breakfast Items & Quantities'}
              </h2>
              <p className="text-xs text-stone-500">
                {restaurantMenu.length > 0
                  ? 'Click any dish below to add it to your order (click again to increase quantity).'
                  : 'Add dishes, specify quantity & unit price.'}
              </p>
            </div>
            <span className="text-xs font-bold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
              {totalItemsCount} total items
            </span>
          </div>

          {restaurantMenu.length > 0 ? (
            <div className="space-y-4">
              {Object.entries(groupedMenu).map(([category, dishes]) => (
                <div key={category} className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    {category}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {dishes.map((dish) => {
                      const inCart = items.find(
                        (it) =>
                          it.menu_item_id === dish.id ||
                          it.item_name.trim().toLowerCase() === dish.name.trim().toLowerCase()
                      );
                      return (
                        <button
                          key={dish.id}
                          type="button"
                          onClick={() => handleAddFromMenu(dish)}
                          className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-1 ${
                            inCart
                              ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-300'
                              : 'bg-[#FAF5ED]/60 hover:bg-amber-50 border-amber-200/60 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-xs font-bold text-stone-900 leading-tight">
                              {dish.name}
                            </span>
                            {inCart && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-black shrink-0">
                                {inCart.quantity}×
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-black text-amber-700">
                            {dish.price} EGP
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Quick Add Favorites:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FALLBACK_POPULAR_ITEMS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleAddCustomItem(preset.name, preset.defaultPrice)}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF5ED] hover:bg-amber-100/90 border border-amber-200/70 text-xs font-semibold text-stone-800 transition-colors flex items-center gap-1.5"
                  >
                    <span>{preset.name}</span>
                    <span className="text-[10px] text-amber-700 font-bold">
                      {preset.defaultPrice} EGP
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Selected Order Items */}
          <div className="space-y-3 pt-2 border-t border-stone-100">
            <span className="text-xs font-bold text-stone-700">Your Selected Items:</span>
            {items.map((item, index) => {
              const lineTotal =
                (parseInt(item.quantity, 10) || 0) * (parseFloat(item.unit_price) || 0);

              return (
                <div
                  key={index}
                  className="p-3.5 rounded-xl bg-stone-50/70 border border-stone-200/80 hover:border-amber-200 transition-all flex flex-col md:flex-row md:items-center gap-3"
                >
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1 md:hidden">
                      Food Item
                    </label>
                    <input
                      type="text"
                      placeholder="Item name"
                      value={item.item_name}
                      onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 bg-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  <div className="w-full md:w-32">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1 md:hidden">
                      Quantity
                    </label>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() =>
                          handleItemChange(
                            index,
                            'quantity',
                            Math.max(1, (parseInt(item.quantity, 10) || 1) - 1)
                          )
                        }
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
                        onClick={() =>
                          handleItemChange(
                            index,
                            'quantity',
                            (parseInt(item.quantity, 10) || 0) + 1
                          )
                        }
                        className="w-8 h-9 rounded-r-lg bg-stone-200 hover:bg-stone-300 font-bold text-stone-700 flex items-center justify-center transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="w-full md:w-32">
                    <label className="block text-[11px] font-bold text-stone-500 mb-1 md:hidden">
                      Unit Price (EGP)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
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

                  <div className="w-full md:w-28 text-right flex md:flex-col justify-between items-center md:items-end">
                    <span className="text-[11px] text-stone-400 font-medium md:hidden">
                      Item Total
                    </span>
                    <span className="text-sm font-black text-stone-900">
                      {lineTotal.toFixed(0)} <span className="text-[10px] text-amber-700">EGP</span>
                    </span>
                  </div>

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
            onClick={() => handleAddCustomItem('', 20)}
            className="w-full py-2.5 px-4 rounded-xl border border-dashed border-amber-300 hover:border-amber-500 bg-[#FAF5ED]/50 hover:bg-[#FAF5ED] text-amber-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-amber-600" /> Add Custom Item (not on menu)
          </button>
        </div>

        {/* Step 3: Special Instructions */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/80 shadow-sm space-y-2">
          <label className="block text-sm font-bold text-stone-900">
            Special Instructions / Comments{' '}
            <span className="text-stone-400 font-normal">(Optional)</span>
          </label>
          <textarea
            rows="2"
            placeholder="e.g. Extra tahini please, warm bread, no spicy..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-stone-50/50 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all resize-none"
          />
        </div>

        {/* Submit Bar */}
        <div className="bg-gradient-to-r from-stone-900 to-stone-800 text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="text-xs text-stone-400 font-medium">
              Food Subtotal (+ delivery share calculated in Order Overview)
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-amber-400">{orderTotal.toFixed(0)}</span>
              <span className="text-sm font-bold text-white">EGP</span>
              <span className="text-xs text-stone-400 ml-2">({totalItemsCount} items)</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || isRoundBlocked || (existingOrderForSelected && !editingOrder)}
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
