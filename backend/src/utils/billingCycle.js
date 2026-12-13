export const DEFAULT_MONTH_START_DAY = 26;

export function normalizeMonthStartDay(val) {
  const num = Number.parseInt(val, 10);
  if (Number.isNaN(num) || num < 1 || num > 31) {
    return DEFAULT_MONTH_START_DAY;
  }
  return num;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function daysInMonth(year, month1Based) {
  return new Date(year, month1Based, 0).getDate();
}

function makeClampedYmd(year, month1Based, desiredDay) {
  const actualDay = Math.min(desiredDay, daysInMonth(year, month1Based));
  return `${year}-${pad2(month1Based)}-${pad2(actualDay)}`;
}

function addDaysYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function shiftYm(ym, deltaMonths) {
  const [y, m] = ym.split('-').map(Number);
  const total = y * 12 + (m - 1) + deltaMonths;
  const ny = Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12 + 1;
  return `${ny}-${pad2(nm)}`;
}

export function formatShortRange(startDate, endDate) {
  if (!startDate || !endDate) return '';
  const parse = (ymd) => {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const s = parse(startDate);
  const e = parse(endDate);
  const sStr = s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const eStr = e.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${sStr} – ${eStr}`;
}

export function getCycleBounds(cycleYm, startDayInput = DEFAULT_MONTH_START_DAY) {
  const startDay = normalizeMonthStartDay(startDayInput);
  const [y, m] = cycleYm.split('-').map(Number);

  let start_date;
  let end_date;

  if (startDay === 1) {
    start_date = makeClampedYmd(y, m, 1);
    end_date = makeClampedYmd(y, m, 31);
  } else if (startDay > 15) {
    const prevYm = shiftYm(cycleYm, -1);
    const [py, pm] = prevYm.split('-').map(Number);
    start_date = makeClampedYmd(py, pm, startDay);
    const nextBoundary = makeClampedYmd(y, m, startDay);
    end_date = addDaysYmd(nextBoundary, -1);
  } else {
    start_date = makeClampedYmd(y, m, startDay);
    const nextYm = shiftYm(cycleYm, 1);
    const [ny, nm] = nextYm.split('-').map(Number);
    const nextBoundary = makeClampedYmd(ny, nm, startDay);
    end_date = addDaysYmd(nextBoundary, -1);
  }

  return {
    cycle_month: cycleYm,
    cycle_year: cycleYm.slice(0, 4),
    start_day: startDay,
    start_date,
    end_date,
    range_label: formatShortRange(start_date, end_date),
  };
}

export function getCycleKeyForDate(dateStr, startDayInput = DEFAULT_MONTH_START_DAY) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return '';
  }
  const cleanDate = dateStr.slice(0, 10);
  const startDay = normalizeMonthStartDay(startDayInput);
  const baseYm = cleanDate.slice(0, 7);

  for (const offset of [-1, 0, 1]) {
    const cand = offset === 0 ? baseYm : shiftYm(baseYm, offset);
    const bounds = getCycleBounds(cand, startDay);
    if (cleanDate >= bounds.start_date && cleanDate <= bounds.end_date) {
      return cand;
    }
  }

  return baseYm;
}

export function formatLocalYmd(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
}

export function getCurrentAndLastCycles(nowDate = new Date(), startDayInput = DEFAULT_MONTH_START_DAY) {
  const startDay = normalizeMonthStartDay(startDayInput);
  const todayYmd = formatLocalYmd(nowDate);
  const currentKey = getCycleKeyForDate(todayYmd, startDay);
  const lastKey = shiftYm(currentKey, -1);

  return {
    today_date: todayYmd,
    month_start_day: startDay,
    current_month: currentKey,
    last_month: lastKey,
    current_cycle: getCycleBounds(currentKey, startDay),
    last_cycle: getCycleBounds(lastKey, startDay),
  };
}
