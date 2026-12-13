import React, { useState, useEffect } from 'react';
import {
  UtensilsCrossed,
  Plus,
  Phone,
  Truck,
  Trash2,
  Edit2,
  Check,
  X,
  PlusCircle,
} from 'lucide-react';
import api from '../services/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

const CATEGORIES = ['Sandwiches', 'Plates', 'Sides', 'Drinks', 'Main'];

export default function Restaurants({ showToast }) {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showAddRestaurant, setShowAddRestaurant] = useState(false);
  const [newRest, setNewRest] = useState({
    name: '',
    phone: '',
    default_delivery_fee: '20',
    notes: '',
  });
  const [creatingRest, setCreatingRest] = useState(false);

  const [editingRestId, setEditingRestId] = useState(null);
  const [editRestForm, setEditRestForm] = useState({});
  const [newDishByRest, setNewDishByRest] = useState({});
  const [editingItemId, setEditingItemId] = useState(null);
  const [editItemForm, setEditItemForm] = useState({});

  const loadRestaurants = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.getRestaurants();
      setRestaurants(res.data || []);
    } catch (err) {
      if (!silent) {
        showToast(err.message || 'Failed to load restaurants', 'error');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadRestaurants();
  }, []);

  useRealtimeEvents('restaurant:updated', () => {
    loadRestaurants({ silent: true });
  });

  const handleCreateRestaurant = async (e) => {
    e.preventDefault();
    if (!newRest.name.trim()) return;
    try {
      setCreatingRest(true);
      const res = await api.createRestaurant({
        name: newRest.name.trim(),
        phone: newRest.phone.trim(),
        default_delivery_fee: parseFloat(newRest.default_delivery_fee) || 0,
        notes: newRest.notes.trim(),
      });
      showToast(res.message || 'Restaurant added!', 'success');
      setNewRest({ name: '', phone: '', default_delivery_fee: '20', notes: '' });
      setShowAddRestaurant(false);
      loadRestaurants();
    } catch (err) {
      showToast(err.message || 'Failed to add restaurant', 'error');
    } finally {
      setCreatingRest(false);
    }
  };

  const handleSaveRestEdit = async (id) => {
    try {
      await api.updateRestaurant(id, editRestForm);
      showToast('Restaurant updated', 'success');
      setEditingRestId(null);
      loadRestaurants();
    } catch (err) {
      showToast(err.message || 'Failed to update restaurant', 'error');
    }
  };

  const handleDeleteRestaurant = async (restaurant) => {
    if (!window.confirm(`Delete "${restaurant.name}" and its entire menu?`)) return;
    try {
      await api.deleteRestaurant(restaurant.id);
      showToast(`Deleted "${restaurant.name}"`, 'success');
      loadRestaurants();
    } catch (err) {
      showToast(err.message || 'Failed to delete restaurant', 'error');
    }
  };

  const handleDishInput = (restId, field, value) => {
    setNewDishByRest((prev) => ({
      ...prev,
      [restId]: {
        name: prev[restId]?.name || '',
        price: prev[restId]?.price || '',
        category: prev[restId]?.category || 'Sandwiches',
        [field]: value,
      },
    }));
  };

  const handleAddDish = async (e, restId) => {
    e.preventDefault();
    const draft = newDishByRest[restId] || {};
    if (!draft.name?.trim()) return;

    try {
      await api.addMenuItem(restId, {
        name: draft.name.trim(),
        price: parseFloat(draft.price) || 0,
        category: draft.category || 'Main',
      });
      showToast(`Added "${draft.name.trim()}" to menu`, 'success');
      setNewDishByRest((prev) => ({
        ...prev,
        [restId]: { name: '', price: '', category: draft.category || 'Sandwiches' },
      }));
      loadRestaurants();
    } catch (err) {
      showToast(err.message || 'Failed to add dish', 'error');
    }
  };

  const handleSaveDishEdit = async (itemId) => {
    try {
      await api.updateMenuItem(itemId, {
        name: editItemForm.name,
        price: parseFloat(editItemForm.price),
        category: editItemForm.category,
      });
      showToast('Dish updated', 'success');
      setEditingItemId(null);
      loadRestaurants();
    } catch (err) {
      showToast(err.message || 'Failed to update dish', 'error');
    }
  };

  const handleDeleteDish = async (itemId, name) => {
    try {
      await api.deleteMenuItem(itemId);
      showToast(`Removed "${name}" from menu`, 'success');
      loadRestaurants();
    } catch (err) {
      showToast(err.message || 'Failed to remove dish', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading restaurants &amp; menus...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
            <UtensilsCrossed className="w-7 h-7 text-[#6897FF]" />
            Restaurants &amp; Menus
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Manage favorite breakfast spots and keep dish prices up to date for your group rounds.
          </p>
        </div>

        <button
          onClick={() => setShowAddRestaurant(!showAddRestaurant)}
          className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-zinc-200 text-zinc-950 rounded-xl text-xs font-extrabold transition-all self-start"
        >
          <PlusCircle className="w-4 h-4" />
          {showAddRestaurant ? 'Close Form' : 'Add Restaurant'}
        </button>
      </div>

      {showAddRestaurant && (
        <form
          onSubmit={handleCreateRestaurant}
          className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-[#6897FF]/40 space-y-4"
        >
          <h2 className="text-sm font-bold text-white">New Breakfast Restaurant</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Restaurant Name (e.g. جاد)"
              value={newRest.name}
              onChange={(e) => setNewRest({ ...newRest, name: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
              required
            />
            <input
              type="text"
              placeholder="Phone / Hotline (e.g. 19000)"
              value={newRest.phone}
              onChange={(e) => setNewRest({ ...newRest, phone: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
            />
            <div className="relative">
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Default Delivery (EGP)"
                value={newRest.default_delivery_fee}
                onChange={(e) => setNewRest({ ...newRest, default_delivery_fee: e.target.value })}
                className="w-full px-3.5 py-2.5 pr-12 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
              />
              <span className="absolute right-3 top-3 text-[10px] font-bold text-zinc-500">EGP</span>
            </div>
            <input
              type="text"
              placeholder="Short note (optional)"
              value={newRest.notes}
              onChange={(e) => setNewRest({ ...newRest, notes: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddRestaurant(false)}
              className="px-4 py-2 rounded-xl border border-white/10 text-xs font-semibold text-zinc-300 hover:bg-white/[0.06]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingRest}
              className="px-5 py-2 rounded-xl bg-[#6897FF] hover:bg-[#5484F5] text-white text-xs font-bold"
            >
              {creatingRest ? 'Saving...' : 'Save Restaurant'}
            </button>
          </div>
        </form>
      )}

      {restaurants.length === 0 ? (
        <div className="bg-[#121418] rounded-[24px] p-10 border border-dashed border-white/15 text-center space-y-2">
          <p className="text-zinc-300 font-bold text-sm">No restaurants added yet</p>
          <p className="text-xs text-zinc-500">Add a breakfast spot above to start building its menu.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {restaurants.map((rest) => {
            const isEditingRest = editingRestId === rest.id;
            const draftDish = newDishByRest[rest.id] || {
              name: '',
              price: '',
              category: 'Sandwiches',
            };
            const items = rest.menu_items || [];

            return (
              <div
                key={rest.id}
                className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                  {isEditingRest ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={editRestForm.name}
                        onChange={(e) => setEditRestForm({ ...editRestForm, name: e.target.value })}
                        className="px-3 py-1.5 rounded-lg border border-[#6897FF] bg-[#191C22] text-white text-sm font-bold"
                      />
                      <input
                        type="text"
                        value={editRestForm.phone}
                        onChange={(e) => setEditRestForm({ ...editRestForm, phone: e.target.value })}
                        placeholder="Phone"
                        className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#191C22] text-white text-sm"
                      />
                      <input
                        type="number"
                        min="0"
                        value={editRestForm.default_delivery_fee}
                        onChange={(e) =>
                          setEditRestForm({ ...editRestForm, default_delivery_fee: e.target.value })
                        }
                        className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#191C22] text-white text-sm"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleSaveRestEdit(rest.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Save
                        </button>
                        <button
                          onClick={() => setEditingRestId(null)}
                          className="px-3 py-1.5 rounded-lg bg-[#191C22] border border-white/10 text-zinc-300 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="text-xl font-black text-white">{rest.name}</h2>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] text-xs font-bold">
                            {items.length} dishes
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#191C22] border border-white/[0.06] text-zinc-300 text-xs font-semibold">
                            <Truck className="w-3 h-3 text-[#6897FF]" /> {rest.default_delivery_fee} EGP delivery
                          </span>
                        </div>
                        <div className="flex items-center gap-4 mt-1 text-xs text-zinc-400">
                          {rest.phone && (
                            <span className="flex items-center gap-1 font-medium">
                              <Phone className="w-3.5 h-3.5 text-[#6897FF]" /> {rest.phone}
                            </span>
                          )}
                          {rest.notes && <span>{rest.notes}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-start sm:self-center">
                        <button
                          onClick={() => {
                            setEditingRestId(rest.id);
                            setEditRestForm({
                              name: rest.name,
                              phone: rest.phone || '',
                              default_delivery_fee: rest.default_delivery_fee ?? 0,
                              notes: rest.notes || '',
                            });
                          }}
                          className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-xl transition-colors"
                          title="Edit restaurant"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteRestaurant(rest)}
                          className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
                          title="Delete restaurant"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2">No dishes in this menu yet. Add one below!</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {items.map((item) => {
                      const isEditingItem = editingItemId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-2xl bg-[#191C22] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                        >
                          {isEditingItem ? (
                            <div className="flex-1 flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={editItemForm.name}
                                onChange={(e) =>
                                  setEditItemForm({ ...editItemForm, name: e.target.value })
                                }
                                className="flex-1 min-w-[100px] px-2 py-1 rounded border border-[#6897FF] bg-[#121418] text-white font-semibold"
                              />
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={editItemForm.price}
                                onChange={(e) =>
                                  setEditItemForm({ ...editItemForm, price: e.target.value })
                                }
                                className="w-16 px-2 py-1 rounded border border-white/10 bg-[#121418] text-white font-bold text-right"
                              />
                              <button
                                onClick={() => handleSaveDishEdit(item.id)}
                                className="p-1 bg-emerald-500 text-white rounded"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingItemId(null)}
                                className="p-1 bg-white/10 text-zinc-300 rounded"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0">
                                <p className="font-bold text-white truncate">{item.name}</p>
                                <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                                  {item.category}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="px-2 py-0.5 rounded-lg bg-[#121418] border border-white/10 font-black text-[#8BB2FF]">
                                  {item.price} EGP
                                </span>
                                <button
                                  onClick={() => {
                                    setEditingItemId(item.id);
                                    setEditItemForm({
                                      name: item.name,
                                      price: item.price,
                                      category: item.category,
                                    });
                                  }}
                                  className="p-1 text-zinc-400 hover:text-white"
                                  title="Edit dish"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteDish(item.id, item.name)}
                                  className="p-1 text-zinc-400 hover:text-rose-400"
                                  title="Remove dish"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={(e) => handleAddDish(e, rest.id)}
                  className="pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap gap-2"
                >
                  <input
                    type="text"
                    placeholder="New dish name (e.g. Foul Sandwich)..."
                    value={draftDish.name}
                    onChange={(e) => handleDishInput(rest.id, 'name', e.target.value)}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
                    required
                  />
                  <select
                    value={draftDish.category}
                    onChange={(e) => handleDishInput(rest.id, 'category', e.target.value)}
                    className="px-3 py-2 rounded-xl border border-white/10 bg-[#191C22] text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <div className="relative w-full sm:w-28">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      placeholder="Price"
                      value={draftDish.price}
                      onChange={(e) => handleDishInput(rest.id, 'price', e.target.value)}
                      className="w-full px-3 py-2 pr-9 rounded-xl border border-white/10 bg-[#191C22] text-white placeholder-zinc-500 text-xs font-bold text-right focus:outline-none focus:ring-1 focus:ring-[#6897FF]"
                      required
                    />
                    <span className="absolute right-2.5 top-2 text-[10px] font-bold text-zinc-500">
                      EGP
                    </span>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold flex items-center justify-center gap-1 shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Dish
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
