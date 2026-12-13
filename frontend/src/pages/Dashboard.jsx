import React, { useState, useEffect } from 'react';
import {
  PlusCircle,
  Users,
  ShoppingBag,
  Calendar as CalendarIcon,
  Clock,
  AlertCircle,
  Sparkles,
  UtensilsCrossed,
  Crown,
  CheckCircle2,
  Phone,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  BarChart3,
} from 'lucide-react';
import api from '../services/api';
import StartRoundModal from '../components/StartRoundModal';
import PollVotingCard from '../components/PollVotingCard';
import { useRealtimeEvents } from '../hooks/useRealtimeEvent';

const DONUT_COLORS = ['#22C55E', '#F97316', '#FACC15', '#6897FF', '#C084FC'];

function SvgDonutChart({ slices, centerValue, centerLabel = 'Total' }) {
  const radius = 54;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  const total = slices.reduce((s, item) => s + Number(item.value || 0), 0);

  let cumulative = 0;

  return (
    <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0 mx-auto sm:mx-0">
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
        <span className="text-base sm:text-lg font-black text-white leading-tight truncate max-w-full">
          {centerValue}
        </span>
        <span className="text-[11px] font-medium text-zinc-400">{centerLabel}</span>
      </div>
    </div>
  );
}

function PaymentScoreMeter({ score }) {
  const totalTicks = 28;
  const litTicks = Math.round((Math.max(0, Math.min(100, score)) / 100) * totalTicks);

  return (
    <div className="p-3 rounded-2xl bg-[#191C22] border border-white/[0.06] flex items-center justify-between gap-3">
      <span className="text-[11px] font-semibold text-zinc-400 whitespace-nowrap">
        Payment Score
      </span>
      <div className="flex items-center gap-[3px] flex-1 justify-center overflow-hidden">
        {Array.from({ length: totalTicks }, (_, i) => {
          const isLit = i < litTicks;
          const color =
            !isLit
              ? 'bg-zinc-700/60'
              : score >= 75
                ? 'bg-emerald-400'
                : score >= 40
                  ? 'bg-amber-400'
                  : 'bg-rose-400';
          return <span key={i} className={`w-[3px] h-4 rounded-full ${color}`} />;
        })}
      </div>
      <span className="text-xs font-black text-white tabular-nums shrink-0">{score}%</span>
    </div>
  );
}

export default function Dashboard({
  currentSession,
  sessions = [],
  appSettings,
  currentUser,
  onSessionChange,
  setCurrentPage,
  onSelectOrderForEdit,
  showToast,
}) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [members, setMembers] = useState([]);
  const [myReport, setMyReport] = useState(null);
  const [error, setError] = useState(null);
  const [showStartRound, setShowStartRound] = useState(false);

  const [chartScope, setChartScope] = useState('yearly'); // 'round' | 'monthly' | 'yearly'
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const loadDashboardData = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError(null);

      const [membersRes, sessionRes, reportRes] = await Promise.all([
        api.getMembers(),
        currentSession?.id ? Promise.resolve({ data: currentSession }) : api.getCurrentSession(),
        api.getMyReport().catch(() => null),
      ]);

      setMembers(membersRes.data || []);
      if (reportRes?.data) {
        setMyReport(reportRes.data);
      }

      const session = sessionRes.data;
      if (session && session.id) {
        const overviewRes = await api.getSessionOverview(session.id);
        setOverview(overviewRes.data);
      } else {
        setOverview(null);
      }
    } catch (err) {
      if (!silent) {
        setError(err.message || 'Failed to load dashboard data');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [currentSession?.id, appSettings?.month_start_day]);

  useRealtimeEvents(
    [
      'order:created',
      'order:updated',
      'order:paid_updated',
      'order:deleted',
      'session:created',
      'session:updated',
      'session:status_changed',
      'vote:updated',
      'member:updated',
      'settings:updated',
    ],
    () => {
      loadDashboardData({ silent: true });
    }
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-[#6897FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium text-sm">Loading Bento Overview...</p>
      </div>
    );
  }

  const session = overview?.session || currentSession || { session_date: 'Today', status: 'active' };
  const poll = overview?.poll || null;
  const summary = overview?.summary || {
    members_ordered_count: 0,
    total_items_count: 0,
    total_food_expenses: 0,
    delivery_fee: 0,
    delivery_share_per_member: 0,
    total_group_expenses: 0,
    collected_amount: 0,
    remaining_amount: 0,
    paid_count: 0,
    individual_expenses: [],
  };
  const orders = overview?.orders || [];
  const consolidated = overview?.consolidated_list || [];

  // Build Chart Bars based on chartScope
  const monthlyBars = (myReport?.monthly_breakdown || []).map((m) => ({
    key: m.month,
    label: m.label,
    value: Number(m.total_spent || 0),
    highlight: m.month === myReport?.periods?.current_month,
    sub: `${m.orders_count} orders`,
  }));

  const roundHistoryBars = sessions
    .slice(0, 10)
    .reverse()
    .map((s) => ({
      key: String(s.id),
      label: s.session_date?.slice(5) || `#${s.id}`,
      value: Number(s.total_expenses || 0),
      highlight: s.id === session?.id,
      sub: s.restaurant_name || 'Round',
    }));

  const currentRoundBars = consolidated.slice(0, 10).map((item, idx) => ({
    key: item.normalized_name,
    label: item.item_name.slice(0, 8),
    value: Number(item.total_cost || 0),
    highlight: idx === 0,
    sub: `${item.total_quantity}× ${item.item_name}`,
  }));

  const activeBars =
    chartScope === 'yearly'
      ? monthlyBars
      : chartScope === 'monthly'
        ? roundHistoryBars
        : currentRoundBars;

  const maxBarValue = Math.max(1, ...activeBars.map((b) => b.value));
  const chartHeadlineTotal =
    chartScope === 'yearly'
      ? myReport?.year_summary?.total_spent ?? 0
      : chartScope === 'monthly'
        ? sessions.slice(0, 10).reduce((acc, s) => acc + Number(s.total_expenses || 0), 0)
        : summary.total_group_expenses || 0;

  const momPct = myReport?.month_comparison?.total_change_pct ?? null;

  // Calendar grid generation
  const calYear = calendarMonth.getFullYear();
  const calMonthIdx = calendarMonth.getMonth();
  const calMonthLabel = calendarMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const firstWeekday = (new Date(calYear, calMonthIdx, 1).getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInCalMonth = new Date(calYear, calMonthIdx + 1, 0).getDate();
  const todayYmd = new Date().toISOString().split('T')[0];

  const sessionsByDate = new Map();
  for (const s of sessions) {
    if (s.session_date && !sessionsByDate.has(s.session_date)) {
      sessionsByDate.set(s.session_date, s);
    }
  }

  const calCells = [];
  for (let i = 0; i < firstWeekday; i++) {
    calCells.push({ empty: true, key: `pre-${i}` });
  }
  for (let day = 1; day <= daysInCalMonth; day++) {
    const ymd = `${calYear}-${String(calMonthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    calCells.push({
      empty: false,
      day,
      ymd,
      round: sessionsByDate.get(ymd) || null,
      isSelected: ymd === session?.session_date || ymd === todayYmd,
    });
  }
  while (calCells.length % 7 !== 0) {
    calCells.push({ empty: true, key: `post-${calCells.length}` });
  }

  // Donut Chart slices (top dishes in current round, or fallback to user's top restaurants)
  const rawSlices =
    consolidated.length > 0
      ? consolidated.slice(0, 5).map((item) => ({
          label: item.item_name,
          value: Number(item.total_cost || 0),
        }))
      : (myReport?.all_time?.top_restaurants || []).slice(0, 5).map((r) => ({
          label: r.restaurant_name,
          value: Number(r.total_spent || 0),
        }));

  const paymentScore =
    orders.length > 0 ? Math.round(((summary.paid_count || 0) / orders.length) * 100) : 100;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-14">
      {error && (
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData()}
            className="px-3 py-1 bg-rose-500 hover:bg-rose-600 text-white rounded-lg font-bold text-xs shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* TOP BENTO ROW: Spend Bar Chart (8 cols) + Calendar & Active Total (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Cols: Financial / Breakfast Spend Chart */}
        <div className="lg:col-span-8 bg-[#121418] rounded-[24px] border border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-zinc-400">
                {chartScope === 'yearly'
                  ? `My ${myReport?.periods?.selected_year || ''} Breakfast Spend`
                  : chartScope === 'monthly'
                    ? 'Recent Group Rounds Spend'
                    : `${session?.restaurant_name || 'Current Round'} Breakdown`}
              </span>
              <div className="flex flex-wrap items-center gap-3 mt-1.5">
                <span className="text-3xl sm:text-4xl font-black text-white tracking-tight tabular-nums">
                  {Number(chartHeadlineTotal).toLocaleString()} EGP
                </span>
                {chartScope === 'yearly' && momPct !== null && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      momPct >= 0
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {momPct >= 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {momPct >= 0 ? '+' : ''}
                    {momPct}%
                  </span>
                )}
                {chartScope === 'yearly' && myReport?.last_month && (
                  <span className="text-xs text-zinc-500">
                    vs {myReport.last_month.total_spent} EGP last cycle
                  </span>
                )}
              </div>
            </div>

            {/* White Active Segmented Switcher */}
            <div className="flex items-center gap-1 bg-[#191C22] p-1 rounded-full border border-white/[0.06] self-start">
              {[
                { id: 'round', label: 'Round' },
                { id: 'monthly', label: 'Recent' },
                { id: 'yearly', label: 'Yearly' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartScope(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    chartScope === tab.id
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Vertical Bar Chart */}
          <div className="overflow-x-auto pb-1">
            {activeBars.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-2xl">
                No breakfast spend recorded for this view yet.
              </div>
            ) : (
              <div className="min-w-[460px] sm:min-w-0 flex items-end justify-between gap-2 sm:gap-3 h-52 pt-4">
                {activeBars.map((bar) => {
                  const pct =
                    bar.value > 0
                      ? Math.max(16, Math.round((bar.value / maxBarValue) * 100))
                      : 10;

                  return (
                    <div
                      key={bar.key}
                      title={`${bar.label}: ${bar.value} EGP (${bar.sub})`}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-2 group"
                    >
                      <div className="w-full max-w-[44px] flex-1 flex items-end justify-center">
                        <div
                          style={{ height: `${pct}%` }}
                          className={`w-full rounded-2xl relative flex flex-col items-center justify-between py-2 px-1 transition-all duration-200 ${
                            bar.highlight
                              ? 'bg-gradient-to-b from-[#74A0FF] to-[#4E7FFF] text-white shadow-lg shadow-[#6897FF]/25'
                              : 'bg-[#1A1D24] bento-hatch border border-white/[0.06] group-hover:border-white/20'
                          }`}
                        >
                          {bar.highlight ? (
                            <>
                              <span className="text-[9px] font-extrabold bg-white/20 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                                Active
                              </span>
                              <span className="text-[10px] font-black tabular-nums">
                                {Math.round(bar.value)}
                              </span>
                            </>
                          ) : (
                            <span className="w-4 h-[2px] rounded-full bg-white/30" />
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold truncate max-w-full ${
                          bar.highlight ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-300'
                        }`}
                      >
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Cols: Calendar Widget + Active Round Balance */}
        <div className="lg:col-span-4 bg-[#121418] rounded-[24px] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(calYear, calMonthIdx - 1, 1))}
                className="w-7 h-7 rounded-full bg-[#191C22] hover:bg-[#232730] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-white">{calMonthLabel}</span>
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(calYear, calMonthIdx + 1, 1))}
                className="w-7 h-7 rounded-full bg-[#191C22] hover:bg-[#232730] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-zinc-500 mb-1.5">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
                <span key={idx}>{d}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calCells.map((cell) =>
                cell.empty ? (
                  <div
                    key={cell.key}
                    className="h-8 rounded-lg bg-[#16181E] bento-hatch border border-white/[0.03]"
                  />
                ) : (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => {
                      if (cell.round) {
                        onSessionChange?.(cell.round);
                        setCurrentPage('overview', { overviewMode: 'detail' });
                      }
                    }}
                    title={
                      cell.round
                        ? `${cell.round.restaurant_name || 'Breakfast Round'} (${cell.round.total_expenses || 0} EGP)`
                        : cell.ymd
                    }
                    className={`h-8 rounded-lg text-xs font-bold flex flex-col items-center justify-center relative transition-all ${
                      cell.isSelected
                        ? 'bg-[#6897FF] text-white shadow-sm shadow-[#6897FF]/30'
                        : cell.round
                          ? 'bg-[#1E222B] hover:bg-[#282D39] text-zinc-100 border border-white/10'
                          : 'bg-[#171920] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {cell.round && !cell.isSelected && (
                      <span className="w-1 h-1 rounded-full bg-emerald-400 absolute bottom-1" />
                    )}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Bottom Inset Card: Active Round Total + Quick CTA */}
          <div className="p-4 rounded-2xl bg-[#191C22] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#232732] border border-white/[0.06] flex items-center justify-center text-[#6897FF] shrink-0">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xl font-black text-white tabular-nums leading-tight">
                    {summary.total_group_expenses} EGP
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {session?.restaurant_name || session?.session_date || 'Current Round'}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                  session?.status === 'active'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : session?.status === 'voting'
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : session?.status === 'locked'
                        ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        : 'bg-white/10 text-zinc-300'
                }`}
              >
                {session?.status === 'completed' ? 'Closed' : session?.status || 'Active'}
              </span>
            </div>

            <div className="flex gap-2">
              {session?.status === 'active' && (
                <button
                  type="button"
                  onClick={() => setCurrentPage('place-order')}
                  className="flex-1 py-2 px-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Place Order
                </button>
              )}
              {(!session?.id || session?.status === 'completed') && (
                <button
                  type="button"
                  onClick={() => setShowStartRound(true)}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#6897FF] hover:bg-[#5484F5] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  Open New Round
                </button>
              )}
              <button
                type="button"
                onClick={() => setCurrentPage('overview', { overviewMode: 'detail' })}
                className="px-3 py-2 rounded-xl bg-[#232732] hover:bg-[#2C3140] text-zinc-200 text-xs font-bold border border-white/[0.06] transition-colors"
              >
                Overview
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Voting Card if active */}
      {session?.status === 'voting' && (
        <PollVotingCard
          session={session}
          poll={poll}
          currentUser={currentUser}
          showToast={showToast}
          onUpdated={(updatedSession) => {
            if (updatedSession) {
              onSessionChange?.(updatedSession);
            }
            loadDashboardData({ silent: true });
          }}
        />
      )}

      {/* BOTTOM BENTO ROW: Round Summary + Donut Chart + Member Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card 1: Round Summary & Quick Stats (4 cols) */}
        <div className="lg:col-span-4 bg-[#121418] rounded-[24px] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#6897FF]" />
                Round Summary
              </h2>
              <button
                type="button"
                onClick={() => setCurrentPage('overview', { overviewMode: 'index' })}
                className="w-8 h-8 rounded-full bg-[#191C22] hover:bg-[#232730] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white"
                title="Open Breakfast Rounds Index"
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              {session?.status === 'completed'
                ? `Closed breakfast round for ${session.restaurant_name || session.session_date}. Total collected: ${summary.collected_amount} of ${summary.total_group_expenses} EGP.`
                : session?.status === 'voting'
                  ? 'Group poll is open. Cast your vote above to unlock today’s menu ordering.'
                  : `${summary.members_ordered_count} of ${members.length} friends ordered ${summary.total_items_count} dishes${session?.restaurant_name ? ` from ${session.restaurant_name}` : ''}.`}
            </p>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 pt-1">
              {session?.leader_name && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#191C22] border border-white/[0.06] text-zinc-200 font-semibold">
                  <Crown className="w-3 h-3 text-amber-400" /> {session.leader_name}
                </span>
              )}
              {session?.leader_payment_info && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#191C22] border border-white/[0.06] text-emerald-300 font-semibold">
                  <CreditCard className="w-3 h-3" /> {session.leader_payment_info}
                </span>
              )}
              {session?.restaurant_phone && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#191C22] border border-white/[0.06] text-zinc-300">
                  <Phone className="w-3 h-3 text-[#6897FF]" /> {session.restaurant_phone}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#191C22] border border-white/[0.06]">
              <span className="text-[11px] text-zinc-400 font-medium block">Orders Placed</span>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-2xl font-black text-white tabular-nums">
                  {summary.members_ordered_count}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                  / {members.length}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#191C22] border border-white/[0.06]">
              <span className="text-[11px] text-zinc-400 font-medium block">Food Dishes</span>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-2xl font-black text-white tabular-nums">
                  {summary.total_items_count}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                  {consolidated.length} types
                </span>
              </div>
            </div>
          </div>

          {session?.status === 'active' && summary.missing_members?.length > 0 && (
            <div className="p-3 rounded-2xl bg-[#191C22] border border-white/[0.06] flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-400 truncate">
                Waiting on:{' '}
                <strong className="text-zinc-200">
                  {summary.missing_members.slice(0, 3).map((m) => m.name).join(', ')}
                  {summary.missing_members.length > 3
                    ? ` +${summary.missing_members.length - 3}`
                    : ''}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage('place-order')}
                className="text-[#6897FF] hover:text-white font-bold shrink-0"
              >
                Order →
              </button>
            </div>
          )}
        </div>

        {/* Card 2: Multi-Segment SVG Donut Chart (4 cols) */}
        <div className="lg:col-span-4 bg-[#121418] rounded-[24px] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">Spending</h2>
            <button
              type="button"
              onClick={() => setCurrentPage('profile')}
              className="px-3 py-1 rounded-full bg-[#191C22] hover:bg-[#232730] border border-white/[0.06] text-[11px] font-semibold text-zinc-300"
            >
              My Report →
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 my-auto">
            <SvgDonutChart
              slices={rawSlices}
              centerValue={`${
                consolidated.length > 0
                  ? summary.total_group_expenses
                  : myReport?.all_time?.total_spent || 0
              } EGP`}
              centerLabel={consolidated.length > 0 ? 'Round Total' : 'All Time'}
            />

            <div className="flex-1 w-full space-y-2">
              {rawSlices.length === 0 ? (
                <p className="text-xs text-zinc-500">No items ordered yet.</p>
              ) : (
                rawSlices.map((slice, idx) => (
                  <div
                    key={`${slice.label}-${idx}`}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0 text-zinc-300">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      <span className="truncate">{slice.label}</span>
                    </span>
                    <span className="font-bold text-white tabular-nums shrink-0">
                      {slice.value} EGP
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#191C22] border border-white/[0.06] text-[11px] text-zinc-400">
            {rawSlices[0]
              ? `Top expense: ${rawSlices[0].label} (${rawSlices[0].value} EGP).`
              : 'Consolidated dishes appear here as friends submit orders.'}
          </div>
        </div>

        {/* Card 3: Member Invoices & Payment Score Meter (4 cols) */}
        <div className="lg:col-span-4 bg-[#121418] rounded-[24px] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Member Bills</h2>
            <button
              type="button"
              onClick={() => setCurrentPage('overview', { overviewMode: 'detail' })}
              className="w-8 h-8 rounded-full bg-[#191C22] hover:bg-[#232730] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white"
              title="Open Order Overview"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <PaymentScoreMeter score={paymentScore} />

          <div className="space-y-2.5 flex-1">
            {orders.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                No member bills in this round yet.
              </div>
            ) : (
              orders.slice(0, 4).map((order) => (
                <div
                  key={order.order_id}
                  onClick={() => {
                    if (
                      session?.status === 'active' &&
                      (!session.leader_id ||
                        session.leader_id === currentUser?.id ||
                        order.member_id === currentUser?.id)
                    ) {
                      onSelectOrderForEdit(order);
                      setCurrentPage('place-order');
                    }
                  }}
                  className="flex items-center justify-between gap-2 py-1.5 px-2 -mx-2 rounded-xl hover:bg-white/[0.04] transition-colors cursor-pointer text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] text-zinc-500 w-10 shrink-0 tabular-nums">
                      {new Date(order.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        order.is_paid
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          order.is_paid ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      {order.is_paid ? 'Paid' : 'Unpaid'}
                    </span>
                    <span className="font-semibold text-zinc-200 truncate">
                      {order.member_name}
                    </span>
                  </div>
                  <span className="font-black text-white tabular-nums shrink-0">
                    {order.final_total ?? order.total_price} EGP
                  </span>
                </div>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={() => setCurrentPage('overview', { overviewMode: 'index' })}
            className="inline-flex items-center gap-1 text-xs font-bold text-zinc-300 hover:text-white transition-colors self-start"
          >
            View all rounds <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <StartRoundModal
        isOpen={showStartRound}
        onClose={() => setShowStartRound(false)}
        currentUser={currentUser}
        showToast={showToast}
        onCreated={(newSess) => {
          onSessionChange?.(newSess);
          setCurrentPage(newSess.status === 'voting' ? 'dashboard' : 'overview');
        }}
      />
    </div>
  );
}
