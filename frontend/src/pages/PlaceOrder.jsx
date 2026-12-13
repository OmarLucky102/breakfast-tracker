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
  const [autoPickedActive, setAutoPickedActive] = useState(false);
  const [hasManualEdits, setHasManualEdits] = useState(false);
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

        if (items.length === 0 && !autoPickedActive && !hasManualEdits) {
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

  useRealtimeEvents(
    ['session:updated', 'session:status_changed', 'restaurant:updated', 'order:created', 'order:deleted'],
    () => {
      loadInitialData();
    }
  );

  // Smart Habit Suggestion: silently auto-pick member's most ordered items for this specific restaurant
  useEffect(() => {
    if (!selectedMemberId || editingOrder) {
      setAutoPickedActive(false);
      return;
    }

    let cancelled = false;
    setHasManualEdits(false);
    setAutoPickedActive(false);

    api
      .getOrderSuggestion(
        selectedMemberId,
        roundSession?.restaurant_id || null,
        roundSession?.id || null
      )
      .then((res) => {
        if (cancelled) return;
        const data = res.data || null;

        if (
          data?.matched_restaurant &&
          data?.auto_pick_recommended &&
          data?.items?.length > 0
        ) {
          setItems(
            data.items.map((it) => ({
              menu_item_id: it.menu_item_id || null,
              item_name: it.item_name,
              quantity: it.quantity,
              unit_price: it.unit_price,
            }))
          );
          if (data.comment) {
            setComment(data.comment);
          }
          setAutoPickedActive(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [selectedMemberId, roundSession?.restaurant_id, roundSession?.id, editingOrder]);

  useEffect(() => {
    if (editingOrder) {
      setSelectedMemberId(editingOrder.member_id.toString());
      setComment(editingOrder.comment || '');
      setAutoPickedActive(false);
      setHasManualEdits(true);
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

  const handleAddFromMenu = (menuItem) => {
    setHasManualEdits(true);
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
    setHasManualEdits(true);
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
    setHasManualEdits(true);
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleItemChange = (index, field, value) => {
    setHasManualEdits(true);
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
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading breakfast menu...</p>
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
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <button
            onClick={() => {
              if (editingOrder) setEditingOrder(null);
              setCurrentPage('dashboard');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Overview
          </button>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {editingOrder ? 'Edit Breakfast Order' : 'Place Breakfast Order'}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            {roundSession?.restaurant_name && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] border border-[#6897FF]/30 font-bold">
                <UtensilsCrossed className="w-3 h-3" /> {roundSession.restaurant_name}
              </span>
            )}
            {roundSession?.leader_name && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#191C22] border border-white/[0.08] text-zinc-200 font-semibold">
                <Crown className="w-3 h-3 text-amber-400" /> Lead: {roundSession.leader_name}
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
            className="px-3 py-1.5 rounded-xl border border-white/10 bg-[#121418] text-xs font-semibold text-zinc-300 hover:text-white"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {isVoting && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Vote className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold">Restaurant voting is currently open!</p>
              <p className="text-amber-200/80">
                Cast your vote for today&apos;s restaurant first. Ordering unlocks once the Round Leader picks the winner.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage('dashboard')}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-zinc-950 text-xs font-bold shrink-0"
          >
            Go Vote Now &rarr;
          </button>
        </div>
      )}

      {!isVoting && isRoundBlocked && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-start gap-3">
          <Lock className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold">
              {roundSession?.status === 'locked'
                ? 'This breakfast round is currently locked by the Round Leader.'
                : 'This breakfast session is closed and read-only.'}
            </p>
            <p className="text-rose-200/80">
              New orders or edits cannot be submitted unless the Round Leader reopens ordering in Order Overview.
            </p>
          </div>
        </div>
      )}

      {formError && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-sm font-semibold">{formError}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Member Selection */}
        <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-bold text-white">
              Who is this order for? <span className="text-[#6897FF]">*</span>
            </label>
            {(orderForOther || !currentUser) && (
              <button
                type="button"
                onClick={() => setShowAddMember(!showAddMember)}
                className="text-xs font-bold text-[#8BB2FF] hover:text-white flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showAddMember ? 'Close' : '+ Add Friend'}
              </button>
            )}
          </div>

          {showAddMember && (
            <div className="p-3.5 rounded-xl bg-[#191C22] border border-white/[0.08] flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Enter friend's name..."
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-white/10 focus:outline-none focus:ring-2 focus:ring-[#6897FF] bg-[#121418] text-white"
              />
              <button
                type="button"
                onClick={handleQuickAddMember}
                disabled={addingMember || !newMemberName.trim()}
                className="px-4 py-2 bg-[#6897FF] hover:bg-[#5484F5] disabled:opacity-50 text-white rounded-lg text-xs font-bold shrink-0"
              >
                {addingMember ? 'Adding...' : 'Save Member'}
              </button>
            </div>
          )}

          {currentUser && !editingOrder && !orderForOther ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#191C22] border border-white/[0.08]">
              <div className="flex items-center gap-3">
                {currentUser.avatar_url ? (
                  <img
                    src={currentUser.avatar_url}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full border border-white/15 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#6897FF] text-white font-bold flex items-center justify-center">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="font-bold text-sm text-white">
                    Ordering as <span className="text-[#8BB2FF]">{currentUser.name}</span>
                  </p>
                  <p className="text-xs text-zinc-400">{currentUser.email || 'Google Account'}</p>
                </div>
              </div>
              {(!roundSession?.leader_id || currentUser.id === roundSession.leader_id) && (
                <button
                  type="button"
                  onClick={() => setOrderForOther(true)}
                  className="text-xs font-bold text-[#8BB2FF] hover:text-white underline"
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
                className="w-full px-4 py-3 rounded-xl border border-white/10 bg-[#191C22] text-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-[#6897FF] disabled:opacity-60"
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
                    className="text-xs font-bold text-zinc-400 hover:text-white underline"
                  >
                    &larr; Switch back to {currentUser.name}
                  </button>
                </div>
              )}
            </div>
          )}

          {existingOrderForSelected && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold">
                  {existingOrderForSelected.member_name} already placed an order in this round (
                  {existingOrderForSelected.food_total ?? existingOrderForSelected.total_price} EGP).
                </p>
                <button
                  type="button"
                  onClick={() => setEditingOrder(existingOrderForSelected)}
                  className="font-extrabold underline text-white hover:text-[#8BB2FF]"
                >
                  Load &amp; edit {existingOrderForSelected.member_name}&apos;s order &rarr;
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Restaurant Menu Picker */}
        <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-[#6897FF]" />
                {roundSession?.restaurant_name
                  ? `${roundSession.restaurant_name} Menu`
                  : 'Breakfast Items & Quantities'}
              </h2>
              <p className="text-xs text-zinc-400">
                {restaurantMenu.length > 0
                  ? 'Click any dish below to add it to your order (click again to increase quantity).'
                  : 'Add dishes, specify quantity & unit price.'}
              </p>
            </div>
            <span className="text-xs font-bold text-zinc-300 bg-[#191C22] border border-white/[0.06] px-2.5 py-1 rounded-full self-start sm:self-center">
              {totalItemsCount} total items
            </span>
          </div>

          {restaurantMenu.length > 0 ? (
            <div className="space-y-4">
              {Object.entries(groupedMenu).map(([category, dishes]) => (
                <div key={category} className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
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
                              ? 'bg-[#6897FF]/15 border-[#6897FF] ring-1 ring-[#6897FF]/40'
                              : 'bg-[#191C22] hover:bg-[#20242C] border-white/[0.08] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1 min-w-0">
                            <span className="text-xs font-bold text-white leading-tight break-words min-w-0">
                              {dish.name}
                            </span>
                            {inCart && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#6897FF] text-white text-[10px] font-black shrink-0">
                                {inCart.quantity}×
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-black text-[#8BB2FF]">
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
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Quick Add Favorites:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FALLBACK_POPULAR_ITEMS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleAddCustomItem(preset.name, preset.defaultPrice)}
                    className="px-2.5 py-1 rounded-lg bg-[#191C22] hover:bg-[#232730] border border-white/[0.08] text-xs font-semibold text-zinc-200 transition-colors flex items-center gap-1.5"
                  >
                    <span>{preset.name}</span>
                    <span className="text-[10px] text-[#8BB2FF] font-bold">
                      {preset.defaultPrice} EGP
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Selected Order Items */}
          <div className="space-y-3 pt-2 border-t border-white/[0.08]">
            <span className="text-xs font-bold text-zinc-300">Your Selected Items:</span>
            {items.map((item, index) => {
              const lineTotal =
                (parseInt(item.quantity, 10) || 0) * (parseFloat(item.unit_price) || 0);

              return (
                <div
                  key={index}
                  className="p-3 sm:p-3.5 rounded-xl bg-[#191C22] border border-white/[0.08] hover:border-white/20 transition-all flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3"
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <input
                      type="text"
                      placeholder="Item name"
                      value={item.item_name}
                      onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                      className="w-full min-w-0 px-3 py-2 rounded-lg border border-white/10 bg-[#121418] text-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      disabled={items.length <= 1}
                      className="md:hidden p-2 text-zinc-400 hover:text-rose-400 disabled:opacity-30 transition-colors rounded-lg hover:bg-rose-500/10 shrink-0"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-12 md:flex items-center gap-2 md:gap-3">
                    <div className="col-span-5 md:w-32">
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
                          className="w-8 h-9 rounded-l-lg bg-[#232732] hover:bg-[#2C3140] font-bold text-white flex items-center justify-center transition-colors shrink-0"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                          className="w-full min-w-0 h-9 text-center border-y border-white/10 bg-[#121418] text-white font-bold text-sm focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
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
                          className="w-8 h-9 rounded-r-lg bg-[#232732] hover:bg-[#2C3140] font-bold text-white flex items-center justify-center transition-colors shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="col-span-4 md:w-32">
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={item.unit_price}
                          onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                          className="w-full px-2.5 sm:px-3 py-2 pr-9 sm:pr-10 rounded-lg border border-white/10 bg-[#121418] text-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-[#6897FF] text-right"
                          required
                        />
                        <span className="absolute right-2 sm:right-2.5 top-2.5 text-[10px] font-bold text-zinc-500 pointer-events-none">
                          EGP
                        </span>
                      </div>
                    </div>

                    <div className="col-span-3 md:w-24 text-right">
                      <span className="text-sm font-black text-white whitespace-nowrap">
                        {lineTotal.toFixed(0)} <span className="text-[10px] text-[#6897FF]">EGP</span>
                      </span>
                    </div>
                  </div>

                  <div className="hidden md:block shrink-0 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      disabled={items.length <= 1}
                      className="p-2 text-zinc-400 hover:text-rose-400 disabled:opacity-30 transition-colors rounded-lg hover:bg-rose-500/10"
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
            className="w-full py-2.5 px-4 rounded-xl border border-dashed border-white/15 hover:border-[#6897FF] bg-[#191C22]/60 hover:bg-[#191C22] text-zinc-300 hover:text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#6897FF]" /> Add Custom Item (not on menu)
          </button>
        </div>

        {/* Step 3: Special Instructions */}
        <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-2">
          <label className="block text-sm font-bold text-white">
            Special Instructions / Comments{' '}
            <span className="text-zinc-500 font-normal">(Optional)</span>
          </label>
          <textarea
            rows="2"
            placeholder="e.g. Extra tahini please, warm bread, no spicy..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm focus:outline-none focus:ring-2 focus:ring-[#6897FF] transition-all resize-none"
          />
        </div>

        {/* Submit Bar */}
        <div className="bg-[#121418] border border-white/[0.08] rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="text-xs text-zinc-400 font-medium">
              Food Subtotal (+ delivery share calculated in Order Overview)
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-white tabular-nums">{orderTotal.toFixed(0)}</span>
              <span className="text-sm font-bold text-[#6897FF]">EGP</span>
              <span className="text-xs text-zinc-500 ml-2">({totalItemsCount} items)</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || isRoundBlocked || (existingOrderForSelected && !editingOrder)}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 font-black text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            {submitting ? (
              'Submitting...'
            ) : editingOrder ? (
              'Update Order'
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Submit Breakfast Order
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
