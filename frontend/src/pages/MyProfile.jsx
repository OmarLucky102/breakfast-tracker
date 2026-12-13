import React, { useState, useEffect } from 'react';
import {
  Lock,
  Calendar,
  TrendingUp,
  TrendingDown,
  UtensilsCrossed,
  ShoppingBag,
  Award,
  Crown,
  CreditCard,
  Check,
  Edit3,
  Printer,
  Download,
  Clock,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Receipt,
  Sparkles,
} from 'lucide-react';
import api from '../services/api';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';
import { getCycleBounds } from '../utils/billingCycle';

const DONUT_COLORS = ['#22C55E', '#F97316', '#FACC15', '#6897FF', '#C084FC'];

function formatMonthLabel(ym, startDay = 26) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '—';
  const [y, m] = ym.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  const monthText = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  if (Number(startDay) === 1) return monthText;
  const bounds = getCycleBounds(ym, startDay);
  return `${monthText} (${bounds.range_label})`;
}

function BentoDonutChart({ slices, centerValue, centerLabel }) {
  const radius = 52;
  const strokeWidth = 17;
  const circumference = 2 * Math.PI * radius;
  const total = slices.reduce((s, item) => s + Number(item.value || 0), 0);
  let cumulative = 0;

  return (
    <div className="relative w-36 h-36 shrink-0 mx-auto sm:mx-0">
      <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="transparent"
          stroke="#222630"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          slices.map((slice, idx) => {
            const val = Number(slice.value || 0);
            if (val <= 0) return null;
            const pct = val / total;
            const dash = Math.max(0, pct * circumference - (slices.length > 1 ? 3 : 0));
            const offset = -(cumulative * circumference);
            cumulative += pct;

            return (
              <circle
                key={`${slice.label}-${idx}`}
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
        <span className="text-base font-black text-white leading-tight truncate max-w-full">
          {centerValue}
        </span>
        <span className="text-[11px] font-medium text-zinc-400">{centerLabel}</span>
      </div>
    </div>
  );
}

export default function MyProfile({
  currentUser,
  appSettings,
  setCurrentPage,
  onUserUpdated,
  showToast,
}) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [selectedYear, setSelectedYear] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [detailScope, setDetailScope] = useState('selected_month');

  const [editingPayment, setEditingPayment] = useState(false);
  const [paymentInput, setPaymentInput] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const loadReport = async ({ year, month, silent = false } = {}) => {
    try {
      if (!silent) {
        if (!report) setLoading(true);
        else setRefreshing(true);
      }
      setError(null);
      const res = await api.getMyReport({ year, month });
      const data = res.data;
      setReport(data);
      setPaymentInput(data?.profile?.payment_info || '');
      if (!year && data?.periods?.selected_year) {
        setSelectedYear(data.periods.selected_year);
      }
      if (!month && data?.periods?.selected_month) {
        setSelectedMonth(data.periods.selected_month);
      }
    } catch (err) {
      if (!silent) {
        setError(err.message || 'Failed to load your personal report');
      }
    } finally {
      if (!silent) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    loadReport({
      year: selectedYear || undefined,
      month: selectedMonth || undefined,
    });
  }, [appSettings?.month_start_day]);

  useRealtimeEvents(
    [
      'order:created',
      'order:updated',
      'order:paid_updated',
      'order:deleted',
      'session:updated',
      'session:status_changed',
      'member:updated',
      'settings:updated',
    ],
    () => {
      loadReport({
        year: selectedYear || undefined,
        month: selectedMonth || undefined,
        silent: true,
      });
    }
  );

  const handleYearChange = (nextYear) => {
    const activeMonthSuffix =
      (report?.periods?.current_month || '').slice(5, 7) ||
      String(new Date().getMonth() + 1).padStart(2, '0');
    const nextMonth =
      selectedMonth && selectedMonth.startsWith(nextYear)
        ? selectedMonth
        : `${nextYear}-${activeMonthSuffix}`;
    setSelectedYear(nextYear);
    setSelectedMonth(nextMonth);
    loadReport({ year: nextYear, month: nextMonth });
  };

  const handleMonthChange = (nextMonth) => {
    const nextYear = nextMonth.slice(0, 4);
    setSelectedMonth(nextMonth);
    setSelectedYear(nextYear);
    loadReport({ year: nextYear, month: nextMonth });
  };

  const handleSavePaymentInfo = async (e) => {
    e.preventDefault();
    if (!report?.profile?.id) return;
    try {
      setSavingPayment(true);
      const res = await api.updateMember(report.profile.id, {
        name: report.profile.name,
        payment_info: paymentInput.trim(),
      });
      setEditingPayment(false);
      showToast('Your payment handle was updated!', 'success');
      if (onUserUpdated && res.data) {
        onUserUpdated(res.data);
      }
      loadReport({
        year: selectedYear || undefined,
        month: selectedMonth || undefined,
        silent: true,
      });
    } catch (err) {
      showToast(err.message || 'Failed to update payment handle', 'error');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleExportCsv = () => {
    if (!report?.orders?.length) {
      showToast('No orders to export yet', 'info');
      return;
    }

    const headers = [
      'Round Code',
      'Date',
      'Restaurant',
      'Status',
      'Items Count',
      'Items Breakdown',
      'Food EGP',
      'Delivery EGP',
      'Total EGP',
      'Payment Status',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = report.orders.map((o) => [
      o.round_code,
      o.session_date,
      o.restaurant_name,
      o.session_status,
      o.items_count,
      o.items.map((it) => `${it.quantity}x ${it.item_name} (${it.total_price} EGP)`).join('; '),
      o.food_total,
      o.delivery_share,
      o.total_price,
      o.is_paid ? 'Paid' : 'Unpaid',
    ]);

    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `my-breakfast-report-${report.periods.selected_year}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Personal report CSV downloaded!', 'success');
  };

  if (loading && !report) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading your private statistics...</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-rose-200">Unable to load your profile report</h3>
            <p className="text-rose-300/80 text-sm mt-1">{error || 'No report data available'}</p>
            <button
              onClick={() => loadReport()}
              className="mt-3 px-3 py-1.5 bg-rose-500 text-white rounded-lg text-xs font-semibold hover:bg-rose-600"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    profile,
    periods,
    this_month: thisMonth,
    last_month: lastMonth,
    month_comparison: mom,
    selected_month: selectedMonthData,
    year_summary: yearSummary,
    all_time: allTime,
    monthly_breakdown: monthlyBreakdown,
    unpaid_orders: unpaidOrders,
    orders,
  } = report;

  const activeScopeData =
    detailScope === 'year'
      ? yearSummary
      : detailScope === 'all_time'
        ? allTime
        : selectedMonthData;

  const activeScopeLabel =
    detailScope === 'year'
      ? `Full Year ${periods.selected_year}`
      : detailScope === 'all_time'
        ? 'All Time (Till Now)'
        : formatMonthLabel(periods.selected_month, periods.month_start_day);

  const scopedOrders =
    detailScope === 'year'
      ? orders.filter((o) => o.year === periods.selected_year)
      : detailScope === 'all_time'
        ? orders
        : orders.filter((o) => o.month === periods.selected_month);

  const maxMonthlySpend = Math.max(1, ...monthlyBreakdown.map((m) => Number(m.total_spent || 0)));

  const donutSlices = activeScopeData.top_restaurants.slice(0, 5).map((r) => ({
    label: r.restaurant_name,
    value: r.total_spent,
  }));

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      {/* Top Private Profile Header Bento */}
      <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          {profile.avatar_url || currentUser?.avatar_url ? (
            <img
              src={profile.avatar_url || currentUser?.avatar_url}
              alt={profile.name}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/15 shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#6897FF] flex items-center justify-center text-white font-black text-xl shrink-0">
              {profile.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                <Lock className="w-3 h-3" /> Private • Visible Only To You
              </span>
              {setCurrentPage && (
                <button
                  type="button"
                  onClick={() => setCurrentPage('settings')}
                  className="no-print inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#191C22] hover:bg-[#232730] border border-white/[0.08] text-zinc-300 text-[10px] font-bold transition-colors"
                >
                  <Calendar className="w-3 h-3 text-[#6897FF]" />
                  Cycle Day {periods.month_start_day || 26}
                </button>
              )}
              {refreshing && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#6897FF] font-semibold">
                  <span className="w-2.5 h-2.5 border-2 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
                  Syncing
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
              {profile.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
              {profile.email && <span>{profile.email}</span>}
              <span className="flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                {profile.rounds_led_count} rounds led
              </span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#6897FF]" />
                {profile.votes_cast_count} votes
              </span>
            </div>
          </div>
        </div>

        <div className="no-print flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191C22] hover:bg-[#232730] text-zinc-200 text-xs font-bold border border-white/[0.08] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#6897FF]" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          </div>

          {editingPayment ? (
            <form
              onSubmit={handleSavePaymentInfo}
              className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 w-full sm:w-auto"
            >
              <input
                type="text"
                value={paymentInput}
                onChange={(e) => setPaymentInput(e.target.value)}
                placeholder="InstaPay / Vodafone Cash"
                className="px-3 py-1.5 rounded-xl bg-[#191C22] border border-[#6897FF] text-white placeholder-zinc-500 text-xs font-semibold focus:outline-none flex-1 min-w-[140px] sm:w-48"
                autoFocus
              />
              <button
                type="submit"
                disabled={savingPayment}
                className="p-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingPayment(false);
                  setPaymentInput(profile.payment_info || '');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#191C22] border border-white/10 text-zinc-300 text-xs font-bold"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingPayment(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#191C22] hover:bg-[#232730] border border-white/[0.08] text-xs text-zinc-300 transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {profile.payment_info
                  ? `Handle: ${profile.payment_info}`
                  : 'Set InstaPay / Cash Handle'}
              </span>
              <Edit3 className="w-3 h-3 text-zinc-500 ml-1" />
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Bento Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* This Month */}
        <div className="bg-[#121418] rounded-[22px] p-4 sm:p-5 border border-[#6897FF]/40">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#8BB2FF]">
              This Month Food
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] text-[10px] font-bold">
              {periods.current_cycle?.range_label || periods.current_month}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {thisMonth.food_spent}
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#6897FF]">EGP</span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-1">
            + {thisMonth.delivery_spent} deliv ={' '}
            <strong className="text-zinc-200">{thisMonth.total_spent} EGP</strong>
          </p>
          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px]">
            <span className="text-zinc-500 font-semibold">
              {thisMonth.orders_count} orders • {thisMonth.items_count} items
            </span>
            {mom.food_change_pct !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-extrabold ${
                  mom.food_diff > 0
                    ? 'text-rose-400'
                    : mom.food_diff < 0
                      ? 'text-emerald-400'
                      : 'text-zinc-400'
                }`}
              >
                {mom.food_diff >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {mom.food_diff >= 0 ? '+' : ''}
                {mom.food_change_pct}%
              </span>
            )}
          </div>
        </div>

        {/* Last Month */}
        <div className="bg-[#121418] rounded-[22px] p-4 sm:p-5 border border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Last Month Food
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 text-[10px] font-bold">
              {periods.last_cycle?.range_label || periods.last_month}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {lastMonth.food_spent}
            </span>
            <span className="text-xs sm:text-sm font-bold text-zinc-400">EGP</span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-1">
            + {lastMonth.delivery_spent} deliv ={' '}
            <strong className="text-zinc-200">{lastMonth.total_spent} EGP</strong>
          </p>
          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] text-zinc-500 font-semibold">
            <span>
              {lastMonth.orders_count} orders • {lastMonth.items_count} items
            </span>
            <span>Avg {lastMonth.avg_total_per_order} EGP</span>
          </div>
        </div>

        {/* Whole Year */}
        <div className="bg-[#121418] rounded-[22px] p-4 sm:p-5 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Year {periods.selected_year}
            </span>
            <BarChart3 className="w-4 h-4 text-[#6897FF] shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {yearSummary.food_spent}
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#6897FF]">EGP food</span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-1">
            Total w/ deliv: <strong className="text-zinc-200">{yearSummary.total_spent} EGP</strong>
          </p>
          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] text-zinc-500 font-semibold">
            <span>
              {yearSummary.orders_count} orders • {yearSummary.items_count} items
            </span>
            <span>Avg {yearSummary.avg_total_per_order} EGP</span>
          </div>
        </div>

        {/* Till Now */}
        <div className="bg-[#121418] rounded-[22px] p-4 sm:p-5 border border-emerald-500/30">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Till Now (All Time)
            </span>
            <Award className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {allTime.food_spent}
            </span>
            <span className="text-xs sm:text-sm font-bold text-emerald-400">EGP food</span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-400 mt-1">
            Total w/ deliv: <strong className="text-zinc-200">{allTime.total_spent} EGP</strong>
          </p>
          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold">
            <span className="text-zinc-500">
              {allTime.orders_count} orders • {allTime.unique_items_count} dishes
            </span>
            <span className={allTime.unpaid_amount > 0 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
              {allTime.unpaid_amount > 0 ? `${allTime.unpaid_amount} EGP due` : 'Settled ✓'}
            </span>
          </div>
        </div>
      </div>

      {/* This Month vs Last Month Favorites */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-[#6897FF]" />
              Most Ordered Restaurant
            </h2>
            <span className="text-[11px] font-semibold text-zinc-500">This vs Last Cycle</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#191C22] border border-[#6897FF]/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8BB2FF] block">
                This Month ({periods.current_cycle?.range_label || periods.current_month})
              </span>
              {thisMonth.most_ordered_restaurant ? (
                <>
                  <p className="text-lg font-black text-white truncate">
                    {thisMonth.most_ordered_restaurant.restaurant_name}
                  </p>
                  <p className="text-xs text-zinc-300 font-semibold">
                    {thisMonth.most_ordered_restaurant.orders_count} orders •{' '}
                    {thisMonth.most_ordered_restaurant.food_spent} EGP food
                  </p>
                </>
              ) : (
                <p className="text-xs text-zinc-500 py-2">No orders yet this cycle</p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#191C22] border border-white/[0.06] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Last Month ({periods.last_cycle?.range_label || periods.last_month})
              </span>
              {lastMonth.most_ordered_restaurant ? (
                <>
                  <p className="text-lg font-black text-white truncate">
                    {lastMonth.most_ordered_restaurant.restaurant_name}
                  </p>
                  <p className="text-xs text-zinc-300 font-semibold">
                    {lastMonth.most_ordered_restaurant.orders_count} orders •{' '}
                    {lastMonth.most_ordered_restaurant.food_spent} EGP food
                  </p>
                </>
              ) : (
                <p className="text-xs text-zinc-500 py-2">No orders last cycle</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              Most Consumed Food Item
            </h2>
            <span className="text-[11px] font-semibold text-zinc-500">This vs Last Cycle</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#191C22] border border-emerald-500/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                This Month ({periods.current_cycle?.range_label || periods.current_month})
              </span>
              {thisMonth.most_consumed_item ? (
                <>
                  <p className="text-lg font-black text-white truncate">
                    {thisMonth.most_consumed_item.item_name}
                  </p>
                  <p className="text-xs text-zinc-300 font-semibold">
                    Qty: <span className="font-black text-emerald-400">{thisMonth.most_consumed_item.total_quantity}</span> •{' '}
                    {thisMonth.most_consumed_item.total_cost} EGP
                  </p>
                </>
              ) : (
                <p className="text-xs text-zinc-500 py-2">No items yet this cycle</p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#191C22] border border-white/[0.06] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Last Month ({periods.last_cycle?.range_label || periods.last_month})
              </span>
              {lastMonth.most_consumed_item ? (
                <>
                  <p className="text-lg font-black text-white truncate">
                    {lastMonth.most_consumed_item.item_name}
                  </p>
                  <p className="text-xs text-zinc-300 font-semibold">
                    Qty: <span className="font-black text-white">{lastMonth.most_consumed_item.total_quantity}</span> •{' '}
                    {lastMonth.most_consumed_item.total_cost} EGP
                  </p>
                </>
              ) : (
                <p className="text-xs text-zinc-500 py-2">No items last cycle</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 12-Month Bento Spend Chart & Monthly Table */}
      <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#6897FF]" />
              Monthly Breakfast Report — {periods.selected_year}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Cycle Day {periods.month_start_day || 26} ({periods.year_range_label || periods.selected_year}). Click any month bar or row to inspect.
            </p>
          </div>

          <div className="no-print flex items-center gap-2">
            <label className="text-xs font-bold text-zinc-400">Year:</label>
            <select
              value={periods.selected_year}
              onChange={(e) => handleYearChange(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-white/10 bg-[#191C22] text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
            >
              {periods.available_years.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Visual 12-Month Bento Bars */}
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[520px] sm:min-w-0 grid grid-cols-12 gap-2 items-end h-48 pt-4">
            {monthlyBreakdown.map((m) => {
              const isSelectedBar = m.month === periods.selected_month;
              const heightPct =
                m.total_spent > 0
                  ? Math.max(16, Math.round((m.total_spent / maxMonthlySpend) * 100))
                  : 10;

              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => {
                    handleMonthChange(m.month);
                    setDetailScope('selected_month');
                  }}
                  title={`${m.label} (${m.range_label}): ${m.food_spent} EGP food + ${m.delivery_spent} EGP deliv`}
                  className="flex flex-col items-center justify-end h-full gap-2 group focus:outline-none"
                >
                  <div className="w-full max-w-[38px] flex-1 flex items-end justify-center">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-2xl relative flex flex-col items-center justify-between py-2 px-1 transition-all ${
                        isSelectedBar
                          ? 'bg-gradient-to-b from-[#74A0FF] to-[#4E7FFF] text-white shadow-lg shadow-[#6897FF]/25'
                          : m.total_spent > 0
                            ? 'bg-[#1A1D24] bento-hatch border border-white/[0.08] group-hover:border-white/25'
                            : 'bg-[#15171D] bento-hatch border border-white/[0.04]'
                      }`}
                    >
                      {isSelectedBar ? (
                        <span className="text-[10px] font-black tabular-nums">
                          {Math.round(m.total_spent)}
                        </span>
                      ) : (
                        <span className="w-4 h-[2px] rounded-full bg-white/25" />
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      isSelectedBar ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-300'
                    }`}
                  >
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Monthly Cards */}
        <div className="md:hidden space-y-2.5">
          {monthlyBreakdown.map((m) => {
            const isSelectedRow =
              detailScope === 'selected_month' && m.month === periods.selected_month;
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => {
                  handleMonthChange(m.month);
                  setDetailScope('selected_month');
                }}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all space-y-1.5 ${
                  isSelectedRow
                    ? 'bg-[#1D2434] border-[#6897FF]'
                    : m.orders_count > 0
                      ? 'bg-[#191C22] border-white/[0.08]'
                      : 'bg-[#15171C] border-white/[0.04] opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm text-white">
                      {m.label} {periods.selected_year}
                    </span>
                    {m.month === periods.current_month && (
                      <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#6897FF]/20 text-[#8BB2FF]">
                        Now
                      </span>
                    )}
                    {m.range_label && (
                      <span className="block text-[10px] text-zinc-500">{m.range_label}</span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="font-black text-sm text-white">{m.total_spent} EGP</span>
                    <span className="block text-[10px] text-zinc-400">
                      {m.orders_count} orders • {m.food_spent} food
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Desktop Monthly Table */}
        <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/[0.08]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#191C22] text-[11px] uppercase tracking-wider text-zinc-400 font-bold">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-3 text-center">Orders</th>
                <th className="py-3 px-3 text-center">Items</th>
                <th className="py-3 px-3 text-right">Food</th>
                <th className="py-3 px-3 text-right">Delivery</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-4">Top Restaurant</th>
                <th className="py-3 px-4">Top Item</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {monthlyBreakdown.map((m) => {
                const isSelectedRow =
                  detailScope === 'selected_month' && m.month === periods.selected_month;
                return (
                  <tr
                    key={m.month}
                    onClick={() => {
                      handleMonthChange(m.month);
                      setDetailScope('selected_month');
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelectedRow
                        ? 'bg-[#6897FF]/10'
                        : m.orders_count > 0
                          ? 'hover:bg-white/[0.03]'
                          : 'opacity-45 hover:opacity-75'
                    }`}
                  >
                    <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                      <div>
                        {m.label} {periods.selected_year}
                        {m.month === periods.current_month && (
                          <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#6897FF]/20 text-[#8BB2FF]">
                            Now
                          </span>
                        )}
                      </div>
                      {m.range_label && (
                        <div className="text-[10px] font-medium text-zinc-500">{m.range_label}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-zinc-300">{m.orders_count}</td>
                    <td className="py-3 px-3 text-center text-zinc-400">{m.items_count}</td>
                    <td className="py-3 px-3 text-right font-bold text-white">{m.food_spent} EGP</td>
                    <td className="py-3 px-3 text-right text-zinc-400">{m.delivery_spent} EGP</td>
                    <td className="py-3 px-3 text-right font-black text-[#8BB2FF]">
                      {m.total_spent} EGP
                    </td>
                    <td className="py-3 px-4 text-zinc-300 truncate max-w-[180px]">
                      {m.most_ordered_restaurant
                        ? `${m.most_ordered_restaurant.restaurant_name} (${m.most_ordered_restaurant.orders_count}x)`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-zinc-300 truncate max-w-[180px]">
                      {m.most_consumed_item
                        ? `${m.most_consumed_item.item_name} (${m.most_consumed_item.total_quantity})`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/10 bg-[#191C22] font-black text-white text-xs sm:text-sm">
                <td className="py-3 px-4">Year {periods.selected_year} Total</td>
                <td className="py-3 px-3 text-center">{yearSummary.orders_count}</td>
                <td className="py-3 px-3 text-center">{yearSummary.items_count}</td>
                <td className="py-3 px-3 text-right">{yearSummary.food_spent} EGP</td>
                <td className="py-3 px-3 text-right">{yearSummary.delivery_spent} EGP</td>
                <td className="py-3 px-3 text-right text-[#8BB2FF]">{yearSummary.total_spent} EGP</td>
                <td className="py-3 px-4 text-xs text-zinc-400">
                  {yearSummary.most_ordered_restaurant?.restaurant_name || '—'}
                </td>
                <td className="py-3 px-4 text-xs text-zinc-400">
                  {yearSummary.most_consumed_item?.item_name || '—'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Unpaid Orders Reminder */}
      {unpaidOrders.length > 0 && (
        <div className="bg-[#181216] rounded-[24px] p-5 border border-rose-500/30 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-rose-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-rose-400" />
              Unpaid Balance ({allTime.unpaid_amount} EGP across {unpaidOrders.length} orders)
            </h2>
            <span className="text-xs font-semibold text-rose-400">
              Send your share to each Round Leader
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {unpaidOrders.map((u) => (
              <div
                key={u.order_id}
                className="p-3.5 rounded-2xl bg-[#121418] border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">
                    {u.restaurant_name} ({u.round_code})
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {u.session_date} • Lead: {u.leader_name}
                  </p>
                  {u.leader_payment_info && (
                    <p className="text-[11px] font-bold text-emerald-400 truncate mt-0.5">
                      {u.leader_payment_info}
                    </p>
                  )}
                </div>
                <span className="text-sm font-black text-rose-400 shrink-0 tabular-nums">
                  {u.total_price} EGP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scoped Deep Dive: Donut Chart + Top Rankings + Order Log */}
      <div className="bg-[#121418] rounded-[24px] p-5 sm:p-6 border border-white/[0.08] space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#6897FF]" />
              Detailed Breakdown — {activeScopeLabel}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Restaurant split, most consumed items, and every personal order.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-[#191C22] p-1 rounded-full border border-white/[0.06]">
              {[
                { id: 'selected_month', label: 'Month View' },
                { id: 'year', label: `Full Year ${periods.selected_year}` },
                { id: 'all_time', label: 'Till Now' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailScope(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    detailScope === t.id
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailScope === 'selected_month' && (
              <select
                value={periods.selected_month}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="w-full sm:w-auto max-w-full px-3 py-1.5 rounded-xl border border-white/10 bg-[#191C22] text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
              >
                {periods.available_months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m, periods.month_start_day)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* 6 Scoped Metric Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {[
            { label: 'Food Spent', val: `${activeScopeData.food_spent} EGP` },
            { label: 'Delivery Share', val: `${activeScopeData.delivery_spent} EGP` },
            { label: 'Total Spent', val: `${activeScopeData.total_spent} EGP`, accent: true },
            { label: 'Avg / Order', val: `${activeScopeData.avg_total_per_order} EGP` },
            { label: 'Restaurants', val: activeScopeData.unique_restaurants_count },
            {
              label: 'Highest Order',
              val: activeScopeData.biggest_order
                ? `${activeScopeData.biggest_order.total_price} EGP`
                : '—',
            },
          ].map((tile) => (
            <div
              key={tile.label}
              className={`p-3 rounded-2xl border ${
                tile.accent
                  ? 'bg-[#6897FF]/10 border-[#6897FF]/30'
                  : 'bg-[#191C22] border-white/[0.06]'
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-zinc-400">{tile.label}</span>
              <p className="text-base font-black text-white mt-0.5 tabular-nums">{tile.val}</p>
            </div>
          ))}
        </div>

        {/* Donut + Top Restaurants + Top Items */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Donut Spend by Restaurant (4 cols) */}
          <div className="lg:col-span-4 p-4 rounded-2xl bg-[#191C22] border border-white/[0.06] space-y-4">
            <h3 className="text-sm font-bold text-white">Spend by Restaurant</h3>
            <div className="flex flex-col sm:flex-row lg:flex-col items-center gap-4">
              <BentoDonutChart
                slices={donutSlices}
                centerValue={`${activeScopeData.total_spent} EGP`}
                centerLabel="Total"
              />
              <div className="w-full space-y-2">
                {donutSlices.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center">No spending in this period.</p>
                ) : (
                  donutSlices.map((s, idx) => (
                    <div key={s.label} className="flex items-center justify-between text-xs gap-2">
                      <span className="flex items-center gap-2 min-w-0 text-zinc-300">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                        />
                        <span className="truncate">{s.label}</span>
                      </span>
                      <span className="font-bold text-white tabular-nums shrink-0">
                        {s.value} EGP
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Top Items (8 cols) */}
          <div className="lg:col-span-8 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              Most Consumed Items ({activeScopeData.top_items.length})
            </h3>
            {activeScopeData.top_items.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">No food items consumed in this period.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {activeScopeData.top_items.slice(0, 14).map((item, idx) => (
                  <div
                    key={item.normalized_name}
                    className="p-3 rounded-2xl bg-[#191C22] border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          idx === 0
                            ? 'bg-emerald-500 text-white'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-white truncate">{item.item_name}</p>
                        <p className="text-[11px] text-zinc-400">{item.orders_count} orders</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#6897FF]/15 text-[#8BB2FF] font-black text-[11px]">
                        x{item.total_quantity}
                      </span>
                      <span className="font-black text-xs text-white tabular-nums">
                        {item.total_cost} EGP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* My Orders History Log */}
        <div className="space-y-3 pt-2 border-t border-white/[0.08]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              My Orders History ({scopedOrders.length})
            </h3>
            <span className="text-xs text-zinc-500">Private to {profile.name}</span>
          </div>

          {scopedOrders.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-white/10 text-center text-xs text-zinc-500">
              No personal orders found in {activeScopeLabel}.
            </div>
          ) : (
            <>
              <div className="md:hidden space-y-2.5">
                {scopedOrders.map((ord) => (
                  <div
                    key={ord.order_id}
                    className="p-3.5 rounded-2xl border border-white/[0.08] bg-[#191C22] space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-[#8BB2FF]">
                            {ord.round_code}
                          </span>
                          <span className="text-zinc-500">{ord.session_date}</span>
                        </div>
                        <p className="font-bold text-white text-sm truncate mt-0.5">
                          {ord.restaurant_name}
                        </p>
                      </div>
                      {ord.is_paid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[10px] shrink-0">
                          <CheckCircle2 className="w-3 h-3" /> Paid
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 font-bold text-[10px] shrink-0">
                          <Clock className="w-3 h-3" /> Unpaid
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {ord.items.map((it) => (
                        <span
                          key={it.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-200 font-medium text-[11px]"
                        >
                          <strong className="text-[#8BB2FF]">{it.quantity}x</strong> {it.item_name}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06]">
                      <span className="text-[11px] text-zinc-400">
                        Food {ord.food_total} + Deliv {ord.delivery_share} EGP
                      </span>
                      <span className="font-black text-sm text-white">{ord.total_price} EGP</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/[0.08]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#191C22] text-[10px] uppercase tracking-wider text-zinc-400 font-bold">
                      <th className="py-3 px-4">Round</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Restaurant</th>
                      <th className="py-3 px-3">Items Consumed</th>
                      <th className="py-3 px-3 text-right">Food</th>
                      <th className="py-3 px-3 text-right">Delivery</th>
                      <th className="py-3 px-3 text-right">Total</th>
                      <th className="py-3 px-4 text-center">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {scopedOrders.map((ord) => (
                      <tr key={ord.order_id} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4 font-mono font-extrabold text-[#8BB2FF] whitespace-nowrap">
                          {ord.round_code}
                        </td>
                        <td className="py-3 px-3 text-zinc-400 whitespace-nowrap font-medium">
                          {ord.session_date}
                        </td>
                        <td className="py-3 px-3 font-bold text-white whitespace-nowrap">
                          {ord.restaurant_name}
                        </td>
                        <td className="py-3 px-3 text-zinc-300 max-w-md">
                          <div className="flex flex-wrap gap-1">
                            {ord.items.map((it) => (
                              <span
                                key={it.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-200 font-medium"
                              >
                                <strong className="text-[#8BB2FF]">{it.quantity}x</strong>{' '}
                                {it.item_name}
                              </span>
                            ))}
                          </div>
                          {ord.comment && (
                            <p className="text-[10px] text-amber-300 mt-1 italic">
                              Note: {ord.comment}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-zinc-300 whitespace-nowrap">
                          {ord.food_total} EGP
                        </td>
                        <td className="py-3 px-3 text-right text-zinc-500 whitespace-nowrap">
                          {ord.delivery_share} EGP
                        </td>
                        <td className="py-3 px-3 text-right font-black text-white whitespace-nowrap">
                          {ord.total_price} EGP
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {ord.is_paid ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[11px]">
                              <CheckCircle2 className="w-3 h-3" /> Paid
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-400 font-bold text-[11px]">
                              <Clock className="w-3 h-3" /> Unpaid
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
