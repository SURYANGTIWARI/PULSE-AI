/**
 * Shared NSE/BSE Indian equity market hours helpers (09:15–15:30 IST, Mon–Fri).
 */

const IST_OFFSET_SEC = 5 * 3600 + 30 * 60; // Fixed UTC+05:30 (no DST)
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface IstClockParts {
  year: number;
  month: number;
  day: number;
  weekday: number; // 0 = Sunday, 6 = Saturday
  hours: number;
  minutes: number;
  seconds: number;
  totalMinutes: number;
}

export function getIstClockParts(now: Date = new Date()): IstClockParts {
  const istMs = now.getTime() + IST_OFFSET_SEC * 1000;
  const d = new Date(istMs);
  const hours = d.getUTCHours();
  const minutes = d.getUTCMinutes();
  const seconds = d.getUTCSeconds();

  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    hours,
    minutes,
    seconds,
    totalMinutes: hours * 60 + minutes,
  };
}

/** True strictly during NSE/BSE Mon–Fri 09:15–15:29:59 IST. */
export function isNseMarketOpen(now: Date = new Date()): boolean {
  const ist = getIstClockParts(now);
  const isWeekday = ist.weekday >= 1 && ist.weekday <= 5;
  return isWeekday && ist.totalMinutes >= 9 * 60 + 15 && ist.totalMinutes < 15 * 60 + 30;
}

/** True during the 15:25–15:29:59 IST intraday auto-square-off window (Mon–Fri). */
export function isAutoSquareOffWindow(now: Date = new Date()): boolean {
  const ist = getIstClockParts(now);
  const isWeekday = ist.weekday >= 1 && ist.weekday <= 5;
  return isWeekday && ist.totalMinutes >= 15 * 60 + 25 && ist.totalMinutes < 15 * 60 + 30;
}

/** Computes remaining seconds until the next weekday 09:15:00 IST open. */
export function getSecondsUntilNextMarketOpen(now: Date = new Date()): number {
  const ist = getIstClockParts(now);
  const openTotalSecs = (9 * 60 + 15) * 60;
  const currentTotalSecs = ist.hours * 3600 + ist.minutes * 60 + ist.seconds;

  let daysToAdd = 0;
  if (ist.weekday === 6) {
    daysToAdd = 2; // Saturday -> Monday
  } else if (ist.weekday === 0) {
    daysToAdd = 1; // Sunday -> Monday
  } else if (currentTotalSecs >= openTotalSecs) {
    daysToAdd = ist.weekday === 5 ? 3 : 1;
  }

  return Math.max(0, daysToAdd * 86400 + (openTotalSecs - currentTotalSecs));
}

/** Formats seconds cleanly: `2d 13h 27m` when >= 24h, `HH:MM:SS` when >= 1h, else `MM:SS`. */
export function formatMarketCountdown(secs: number): string {
  const safeSecs = Math.max(0, Math.floor(secs));
  if (safeSecs >= 86400) {
    const days = Math.floor(safeSecs / 86400);
    const hours = Math.floor((safeSecs % 86400) / 3600);
    const minutes = Math.floor((safeSecs % 3600) / 60);
    return `${days}d ${hours}h ${minutes.toString().padStart(2, '0')}m`;
  }
  const h = Math.floor(safeSecs / 3600);
  const m = Math.floor((safeSecs % 3600) / 60);
  const s = safeSecs % 60;
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/** Formats epoch seconds strictly as `YYYY-MM-DD HH:mm:ss IST` for Lightweight Charts crosshair. */
export function formatEpochToIstCrosshair(epochSec: number): string {
  const d = new Date((epochSec + IST_OFFSET_SEC) * 1000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss} IST`;
}

/**
 * Formats epoch seconds strictly in Asia/Kolkata (IST) for Lightweight Charts timeScale ticks.
 * Matches Lightweight Charts TickMarkType enum values (0=Year, 1=Month, 2=DayOfMonth, 3=Time, 4=TimeWithSeconds).
 */
export function formatEpochToIstTick(epochSec: number, tickMarkType: number): string {
  const d = new Date((epochSec + IST_OFFSET_SEC) * 1000);
  const yyyy = d.getUTCFullYear();
  const monthName = MONTHS_SHORT[d.getUTCMonth()] ?? '';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');

  switch (tickMarkType) {
    case 0: // Year
      return String(yyyy);
    case 1: // Month
      return monthName;
    case 2: // DayOfMonth
      return `${dd} ${monthName}`;
    case 3: // Time
    case 4: // TimeWithSeconds
    default:
      return `${hh}:${min} IST`;
  }
}

/**
 * Advances an origin epoch (seconds) by offsetMinutes strictly inside NSE trading hours
 * (09:15–15:30 IST, Mon–Fri), rolling past closing bell / weekends to the next 09:15 IST open.
 */
export function advanceNseSessionEpoch(originEpochSec: number, offsetMinutes: number): number {
  let istSec = originEpochSec + IST_OFFSET_SEC;

  const snapNextTradingOpen = (sec: number): number => {
    const d = new Date(sec * 1000);
    d.setUTCDate(d.getUTCDate() + 1);
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
      d.setUTCDate(d.getUTCDate() + 1);
    }
    d.setUTCHours(9, 15, 0, 0);
    return Math.floor(d.getTime() / 1000);
  };

  const d0 = new Date(istSec * 1000);
  const day0 = d0.getUTCDay();
  const mins0 = d0.getUTCHours() * 60 + d0.getUTCMinutes();
  if (day0 === 0 || day0 === 6 || mins0 >= 15 * 60 + 30) {
    istSec = snapNextTradingOpen(istSec);
  } else if (mins0 < 9 * 60 + 15) {
    d0.setUTCHours(9, 15, 0, 0);
    istSec = Math.floor(d0.getTime() / 1000);
  }

  let remSecs = Math.max(0, offsetMinutes * 60);
  while (remSecs > 0) {
    const cur = new Date(istSec * 1000);
    const close = new Date(istSec * 1000);
    close.setUTCHours(15, 30, 0, 0);
    const availSecs = Math.max(0, Math.floor((close.getTime() - cur.getTime()) / 1000));

    if (availSecs >= remSecs) {
      istSec += remSecs;
      remSecs = 0;
    } else {
      remSecs -= availSecs;
      istSec = snapNextTradingOpen(istSec);
    }
  }

  return istSec - IST_OFFSET_SEC;
}
