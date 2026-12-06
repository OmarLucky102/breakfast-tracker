import React, { useState, useEffect } from 'react';
import { UtensilsCrossed, Crown, X } from 'lucide-react';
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
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [restaurantId, setRestaurantId] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('0');

  useEffect(() => {
    if (!isOpen) return;
    setSessionDate(new Date().toISOString().split('T')[0]);
    setLoading(true);
    api
      .getRestaurants()
      .then((res) => {
        const list = res.data || [];
        setRestaurants(list);
        if (list.length > 0) {
          setRestaurantId(list[0].id.toString());
          setDeliveryFee(String(list[0].default_delivery_fee ?? 0));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await api.createSession({
        session_date: sessionDate,
        restaurant_id: restaurantId ? parseInt(restaurantId, 10) : null,
        leader_id: currentUser?.id || null,
        delivery_fee: parseFloat(deliveryFee) || 0,
      });
      showToast('Breakfast round opened! You are the Round Leader.', 'success');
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
      <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-stone-200 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-amber-600" />
              Open Breakfast Round
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Pick today's restaurant and become the Round Leader.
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
                    {r.name} ({r.menu_items_count || r.menu_items?.length || 0} dishes • {r.default_delivery_fee} EGP delivery)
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
            <p className="text-[11px] text-stone-400 mt-1">
              Split equally among members who order. You can adjust this later.
            </p>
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
              {submitting ? 'Opening...' : 'Open Breakfast Round'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
