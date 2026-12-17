import { describe, expect, it } from 'vitest';
import { resolvePunchOutStatus } from '../modules/attendance/attendance.service.js';
import { computeWorkMinutes, determinePunchInStatus } from '../utils/date.js';

describe('Attendance business rules', () => {
  it('marks punch-in at or before 09:30 as PRESENT and after 09:30 as LATE', () => {
    const onTime = new Date(2026, 11, 9, 9, 30, 0);
    const early = new Date(2026, 11, 9, 9, 10, 0);
    const late = new Date(2026, 11, 9, 9, 31, 0);

    expect(determinePunchInStatus(early, 9, 30)).toBe('PRESENT');
    expect(determinePunchInStatus(onTime, 9, 30)).toBe('PRESENT');
    expect(determinePunchInStatus(late, 9, 30)).toBe('LATE');
  });

  it('computes non-negative work minutes between punch-in and punch-out', () => {
    const inTime = new Date('2026-12-09T09:00:00.000Z');
    const outTime = new Date('2026-12-09T17:45:00.000Z');
    expect(computeWorkMinutes(inTime, outTime)).toBe(525);
    expect(computeWorkMinutes(outTime, inTime)).toBe(0);
  });

  it('downgrades status to HALF_DAY when shift duration is under 4 hours', () => {
    expect(resolvePunchOutStatus('PRESENT', 180)).toBe('HALF_DAY');
    expect(resolvePunchOutStatus('LATE', 239)).toBe('HALF_DAY');
    expect(resolvePunchOutStatus('PRESENT', 240)).toBe('PRESENT');
    expect(resolvePunchOutStatus('LATE', 480)).toBe('LATE');
    expect(resolvePunchOutStatus('ON_LEAVE', 60)).toBe('ON_LEAVE');
  });
});
