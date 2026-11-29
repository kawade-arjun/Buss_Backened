import { getTodayDateStr, normalizeDateStr } from './date.js';

/**
 * Returns school operating dates (Mon-Fri) for a YYYY-MM month up to todayDateStr,
 * plus any weekend dates that actually had attendance recorded.
 */
export function getMonthWorkingDates(yearMonth, todayDateStr = getTodayDateStr(), extraDates = []) {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr); // 1-12
  if (!year || !month || month < 1 || month > 12) return [];

  const currentYm = todayDateStr.slice(0, 7);
  if (yearMonth > currentYm) return [];

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const maxDay = yearMonth === currentYm ? Math.min(daysInMonth, Number(todayDateStr.slice(8, 10))) : daysInMonth;

  const extraSet = new Set(extraDates.map(normalizeDateStr).filter((d) => d.startsWith(yearMonth)));
  const workingDates = [];

  for (let day = 1; day <= maxDay; day += 1) {
    const dt = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = dt.getUTCDay(); // 0=Sun, 6=Sat
    const dateStr = `${yearStr}-${monthStr}-${String(day).padStart(2, '0')}`;
    if ((dayOfWeek !== 0 && dayOfWeek !== 6) || extraSet.has(dateStr)) {
      workingDates.push(dateStr);
    }
  }

  return workingDates;
}

export function computeMonthlySummary(yearMonth, attendanceRows, todayDateStr = getTodayDateStr()) {
  const recordByDate = new Map();
  for (const row of attendanceRows) {
    const dateStr = normalizeDateStr(row.attendance_date);
    if (dateStr.startsWith(yearMonth)) {
      recordByDate.set(dateStr, { ...row, attendance_date: dateStr });
    }
  }

  const workingDates = getMonthWorkingDates(yearMonth, todayDateStr, [...recordByDate.keys()]);
  const totalWorkingDays = workingDates.length;
  const presentDays = workingDates.filter((d) => recordByDate.has(d)).length;
  const absentDays = Math.max(0, totalWorkingDays - presentDays);
  const attendancePercentage = totalWorkingDays > 0
    ? Number(((presentDays / totalWorkingDays) * 100).toFixed(1))
    : 0;

  const dailyRecords = [...workingDates].reverse().map((dateStr) => {
    const rec = recordByDate.get(dateStr);
    if (rec) {
      return {
        date: dateStr,
        status: 'PRESENT',
        scan_time: rec.scan_time,
        bus_number: rec.bus_number || null,
        bus_name: rec.bus_name || null,
        route_name: rec.route_name,
        source: rec.source
      };
    }
    return {
      date: dateStr,
      status: 'ABSENT',
      scan_time: null,
      bus_number: null,
      bus_name: null,
      route_name: null,
      source: null
    };
  });

  return {
    month: yearMonth,
    total_working_days: totalWorkingDays,
    present_days: presentDays,
    absent_days: absentDays,
    attendance_percentage: attendancePercentage,
    daily_records: dailyRecords
  };
}
