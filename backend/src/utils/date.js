import { env } from '../config/env.js';

export function normalizeRfidUid(rawUid) {
  if (!rawUid || typeof rawUid !== 'string') return '';
  return rawUid.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
}

export function normalizeDateStr(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).slice(0, 10);
}

export function formatDateTimeInTz(dateInput = new Date(), timeZone = env.appTimezone) {
  const dateObj = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dateObj.getTime())) {
    throw new Error('Invalid date/timestamp supplied');
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(dateObj);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;

  return {
    date: `${map.year}-${map.month}-${map.day}`,
    time: `${hour}:${map.minute}:${map.second}`,
    iso: dateObj.toISOString()
  };
}

export function getTodayDateStr(timeZone = env.appTimezone) {
  return formatDateTimeInTz(new Date(), timeZone).date;
}

export function getCurrentYearMonth(timeZone = env.appTimezone) {
  return getTodayDateStr(timeZone).slice(0, 7);
}

export function isValidYearMonth(ym) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
}

export function isValidDateStr(d) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d);
}
