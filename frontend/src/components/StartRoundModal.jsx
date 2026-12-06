import React, { useState, useEffect } from 'react';
import { UtensilsCrossed, Crown, X, Vote, Zap } from 'lucide-react';
import api from '../services/api';

export default function StartRoundModal({
  isOpen,
  onClose,
  currentUser,
  onCreated,
  showToast,
}) {
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [mode, setMode] = useState('direct'); // 'direct' | 'voting'
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [restaurantId, setRestaurantId] = useState('');
  const [pollIds, setPollIds] = useState([]);
  const [deliveryFee, setDeliveryFee] = useState('0');
  const [splitMode, setSplitMode] = useState('equal');

  useEffect(() => {
    if (!isOpen) return;
    setSessionDate(new Date().toISOString().split('T')[0]);
    setMode('direct');
    setSplitMode('equal');
    setLoading(true);

    api
      .getRestaurants()
      .then((res) => {
        const list = res.data || [];
        setRestaurants(list);
        if (list.length > 0) {
          setRestaurantId(list[0].id.toString());
          setDeliveryFee(String(list[0].default_delivery_fee ?? 0));
          setPollIds(list.slice(0, Math.min(3, list.length)).map((r) => r.id));
        }
      })
      .catch((err) => {
        showToast(err.message || 'Failed to load restaurants', 'error');
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  const handleRestaurantChange = (value) => {
    setRestaurantId(value);
    const chosen = restaurants.find((r) => r.id.toString() === value);
    if (chosen) {
      setDeliveryFee(String(chosen.default_delivery_fee ?? 0));
    }
  };

  const togglePollRestaurant = (id) => {
    setPollIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'voting' && pollIds.length < 2) {
      showToast('Select at least 2 restaurants to open a vote', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload =
        mode === 'voting'
          ? {
              mode: 'voting',
              session_date: sessionDate,
              leader_id: currentUser?.id || null,
              delivery_split_mode: splitMode,
              poll_restaurant_ids: pollIds,
            }
          : {
              mode: 'direct',
              session_date: sessionDate,
              restaurant_id: restaurantId ? parseInt(restaurantId, 10) : null,
              leader_id: currentUser?.id || null,
              delivery_fee: parseFloat(deliveryFee) || 0,
              delivery_split_mode: splitMode,
            };

      const res = await api.createSession(payload);
      showToast(res.message || 'Breakfast round opened!', 'success');
      onCreated(res.data);
      onClose();
    } catch (err) {
      showToast(err.message || 'Failed to open breakfast round', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-xl border border-stone-200 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-amber-600" />
              Open Breakfast Round
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Choose directly or start a quick restaurant vote with friends.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {currentUser && (
          <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-200/70 flex items-center gap-2.5 text-xs">
            <Crown className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-amber-950">
              Round Leader: <span className="font-black">{currentUser.name}</span>
            </span>
          </div>
        )}

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-stone-100">
          <button
            type="button"
            onClick={() => setMode('direct')}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              mode === 'direct'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" /> Direct Pick
          </button>
          <button
            type="button"
            onClick={() => setMode('voting')}
            className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              mode === 'voting'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <Vote className="w-3.5 h-3.5 text-amber-500" /> Group Vote
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Breakfast Date
            </label>
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>

          {mode === 'direct' ? (
            <>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Choose Restaurant
                </label>
                {loading ? (
                  <p className="text-xs text-stone-400 py-2">Loading restaurants...</p>
                ) : (
                  <select
                    value={restaurantId}
                    onChange={(e) => handleRestaurantChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Custom / No fixed restaurant</option>
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.menu_items_count || r.menu_items?.length || 0} dishes •{' '}
                        {r.default_delivery_fee} EGP delivery)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Delivery / Service Fee (EGP)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Select Candidate Restaurants (at least 2)
              </label>
              {loading ? (
                <p className="text-xs text-stone-400 py-2">Loading restaurants...</p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {restaurants.map((r) => {
                    const checked = pollIds.includes(r.id);
                    return (
                      <label
                        key={r.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer text-xs transition-all ${
                          checked
                            ? 'bg-amber-50 border-amber-400 font-bold text-stone-900'
                            : 'bg-stone-50/70 border-stone-200 text-stone-600'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePollRestaurant(r.id)}
                            className="accent-amber-500 w-4 h-4"
                          />
                          <span>{r.name}</span>
                        </div>
                        <span className="text-[11px] text-amber-700 font-semibold">
                          {r.menu_items_count || r.menu_items?.length || 0} dishes
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Delivery Fee Split Method
            </label>
            <select
              value={splitMode}
              onChange={(e) => setSplitMode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="equal">Equal Split (same delivery fee per person)</option>
              <option value="proportional">Proportional Split (by order subtotal)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {submitting
                ? 'Opening...'
                : mode === 'voting'
                  ? 'Start Restaurant Vote'
                  : 'Open Breakfast Round'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
