import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Calendar,
  Save,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  UserCircle,
  CreditCard,
  Info,
} from 'lucide-react';
import api from '../services/api';
import {
  DEFAULT_MONTH_START_DAY,
  getCurrentAndLastCycles,
  getCycleBounds,
} from '../utils/billingCycle';

const DAY_PRESETS = [
  { day: 26, label: 'Day 26 (Salary Default)' },
  { day: 25, label: 'Day 25' },
  { day: 27, label: 'Day 27' },
  { day: 28, label: 'Day 28' },
  { day: 1, label: 'Day 1 (Calendar Month)' },
  { day: 15, label: 'Day 15 (Mid-Month)' },
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Settings({
  appSettings,
  onSettingsUpdated,
  currentUser,
  setCurrentPage,
  showToast,
}) {
  const savedDay = appSettings?.month_start_day || DEFAULT_MONTH_START_DAY;
  const [selectedDay, setSelectedDay] = useState(savedDay);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedDay(savedDay);
  }, [savedDay]);

  const previewCycles = getCurrentAndLastCycles(new Date(), selectedDay);
  const previewYear = previewCycles.current_month.slice(0, 4);
  const yearPreviewMonths = SHORT_MONTHS.map((label, idx) => {
    const ym = `${previewYear}-${String(idx + 1).padStart(2, '0')}`;
    const b = getCycleBounds(ym, selectedDay);
    return { label, ym, ...b };
  });

  const hasChanges = Number(selectedDay) !== Number(savedDay);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await api.updateSettings({ month_start_day: Number(selectedDay) });
      onSettingsUpdated?.(res.data);
      showToast(
        res.message || `Monthly cycle updated to start on day ${selectedDay}!`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Failed to save app settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
          <SettingsIcon className="w-7 h-7 text-[#6897FF]" />
          App Settings
        </h1>
        <p className="text-zinc-400 text-sm mt-1">
          Configure the whole app&apos;s salary / billing cycle so all monthly reports and cycle filters align with payday.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[#121418] rounded-[24px] p-6 sm:p-7 border border-white/[0.08] space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#6897FF] text-white flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                Salary / Month Cycle Start Day
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                All monthly calculations (&quot;This Month&quot;, &quot;Last Month&quot;, and yearly 12-month reports) start on this day across the app.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold self-start sm:self-center shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Active: Day {savedDay}
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Quick Presets
            </label>
            <div className="flex flex-wrap gap-2">
              {DAY_PRESETS.map((preset) => {
                const isSelected = Number(selectedDay) === preset.day;
                return (
                  <button
                    key={preset.day}
                    type="button"
                    onClick={() => setSelectedDay(preset.day)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all ${
                      isSelected
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-[#191C22] hover:bg-[#232730] text-zinc-300 border-white/[0.08]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-1">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Pick Any Day of the Month (1 – 31)
              </label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-2xl border border-white/10 bg-[#191C22] font-bold text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#6897FF]"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => (
                  <option key={dayNum} value={dayNum}>
                    Day {dayNum} of every month {dayNum === 26 ? '(Default Payday)' : dayNum === 1 ? '(Calendar Month)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#191C22] border border-white/[0.06] text-xs text-zinc-300 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#6897FF] shrink-0 mt-0.5" />
              <p>
                {selectedDay === 1
                  ? 'Standard calendar month mode: runs from the 1st to the last day of each month.'
                  : `With Day ${selectedDay}, each breakfast cycle starts on day ${selectedDay} and ends the day before day ${selectedDay} next month. (Days 29–31 clamp to month-end automatically.)`}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#191C22] border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#6897FF]" /> Live Cycle Preview
            </span>
            <span className="text-[11px] font-semibold text-zinc-500">
              Today: {previewCycles.today_date}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#121418] border border-[#6897FF]/40">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8BB2FF]">
                This Month Cycle ({previewCycles.current_month})
              </span>
              <p className="text-lg font-black text-white mt-1">
                {previewCycles.current_cycle.range_label}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 font-mono">
                {previewCycles.current_cycle.start_date} → {previewCycles.current_cycle.end_date}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#121418] border border-white/[0.06]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Last Month Cycle ({previewCycles.last_month})
              </span>
              <p className="text-lg font-black text-white mt-1">
                {previewCycles.last_cycle.range_label}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5 font-mono">
                {previewCycles.last_cycle.start_date} → {previewCycles.last_cycle.end_date}
              </p>
            </div>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block mb-2">
              {previewYear} 12-Month Salary Cycle Schedule
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-[11px]">
              {yearPreviewMonths.map((item) => (
                <div
                  key={item.ym}
                  className={`px-2.5 py-2 rounded-xl border ${
                    item.ym === previewCycles.current_month
                      ? 'bg-[#6897FF]/15 border-[#6897FF]/50 text-white font-bold'
                      : 'bg-[#121418] border-white/[0.06] text-zinc-400'
                  }`}
                >
                  <div className="font-bold text-white">{item.label}</div>
                  <div className="text-[10px] text-zinc-400">{item.range_label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => setSelectedDay(DEFAULT_MONTH_START_DAY)}
            disabled={Number(selectedDay) === DEFAULT_MONTH_START_DAY}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/10 text-xs font-bold text-zinc-300 hover:bg-white/[0.06] disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Day 26
          </button>

          <button
            type="submit"
            disabled={saving || !hasChanges}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-extrabold transition-all"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving Setting...' : hasChanges ? 'Save App Setting' : 'Saved ✓'}
          </button>
        </div>
      </form>

      {currentUser && (
        <div className="bg-[#121418] rounded-[24px] p-5 border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#191C22] border border-white/[0.06] text-[#6897FF] flex items-center justify-center shrink-0">
              <UserCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Your Personal Statistics &amp; Report</h3>
              <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-0.5">
                <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Payment Handle:{' '}
                  <strong className="text-zinc-200">{currentUser.payment_info || 'Not set yet'}</strong>
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage('profile')}
            className="px-4 py-2 rounded-xl bg-[#6897FF] hover:bg-[#5484F5] text-white text-xs font-bold transition-colors self-start sm:self-center"
          >
            View My Statistics →
          </button>
        </div>
      )}
    </div>
  );
}
