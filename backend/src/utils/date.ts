export function toIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMonthRange(year: number, month: number): { startDate: string; endDate: string } {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  return {
    startDate: toIsoDate(start),
    endDate: toIsoDate(end),
  };
}

export function getWorkingDaysInMonth(year: number, month: number): number {
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDays = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dow = new Date(year, month - 1, day).getDay();
    if (dow !== 0 && dow !== 6) {
      workingDays += 1;
    }
  }
  return workingDays;
}

export function getWorkingDaysElapsedInMonth(
  year: number,
  month: number,
  referenceDate: Date = new Date(),
): number {
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const totalInMonth = getWorkingDaysInMonth(year, month);

  if (year < refYear || (year === refYear && month < refMonth)) {
    return totalInMonth;
  }
  if (year > refYear || (year === refYear && month > refMonth)) {
    return 0;
  }

  const maxDay = referenceDate.getDate();
  let elapsed = 0;
  for (let day = 1; day <= maxDay; day += 1) {
    const dow = new Date(year, month - 1, day).getDay();
    if (dow !== 0 && dow !== 6) {
      elapsed += 1;
    }
  }
  return elapsed;
}

export function determinePunchInStatus(
  punchIn: Date,
  workStartHour: number,
  workStartMinute: number,
): 'PRESENT' | 'LATE' {
  const hour = punchIn.getHours();
  const minute = punchIn.getMinutes();
  if (hour > workStartHour || (hour === workStartHour && minute > workStartMinute)) {
    return 'LATE';
  }
  return 'PRESENT';
}

export function computeWorkMinutes(punchIn: Date, punchOut: Date): number {
  const diffMs = punchOut.getTime() - punchIn.getTime();
  return Math.max(0, Math.round(diffMs / 60_000));
}
