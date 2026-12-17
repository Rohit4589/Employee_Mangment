import { describe, expect, it } from 'vitest';
import { calculateMonthlySalary } from '../modules/payroll/payroll.service.js';

describe('calculateMonthlySalary', () => {
  it('computes full net salary with zero attendance deductions when all working days are present', () => {
    const result = calculateMonthlySalary({
      baseSalary: 80000,
      hraAllowance: 15000,
      otherAllowance: 5000,
      pfDeduction: 3600,
      taxDeduction: 6400,
      workingDays: 20,
      workingDaysElapsed: 20,
      presentDays: 20,
      halfDays: 0,
      leaveDays: 0,
      explicitAbsentDays: 0,
    });

    expect(result.grossSalary).toBe(100000);
    expect(result.fixedDeductions).toBe(10000);
    expect(result.perDayRate).toBe(5000);
    expect(result.absentDaysFinal).toBe(0);
    expect(result.attendanceDeductionFinal).toBe(0);
    expect(result.finalNetSalary).toBe(90000);
    expect(result.earnedNetToDate).toBe(90000);
  });

  it('deducts proportionally for absent and half days in final payroll', () => {
    const result = calculateMonthlySalary({
      baseSalary: 60000,
      hraAllowance: 12000,
      otherAllowance: 8000,
      pfDeduction: 3000,
      taxDeduction: 5000,
      workingDays: 20,
      workingDaysElapsed: 20,
      presentDays: 16,
      halfDays: 2,
      leaveDays: 0,
      explicitAbsentDays: 2,
    });

    // Gross = 80000, perDayRate = 4000
    // absentDaysFinal = 20 - (16 + 2 + 0) = 2
    // attendanceDeductionFinal = (2 + 2 * 0.5) * 4000 = 12000
    // finalNetSalary = 80000 - 8000 - 12000 = 60000
    expect(result.absentDaysFinal).toBe(2);
    expect(result.attendanceDeductionFinal).toBe(12000);
    expect(result.finalNetSalary).toBe(60000);
  });

  it('calculates mid-month live earned salary without penalizing remaining future days', () => {
    const result = calculateMonthlySalary({
      baseSalary: 88000,
      hraAllowance: 12000,
      otherAllowance: 10000,
      pfDeduction: 4000,
      taxDeduction: 7000,
      workingDays: 22,
      workingDaysElapsed: 10,
      presentDays: 10,
      halfDays: 0,
      leaveDays: 0,
      explicitAbsentDays: 0,
    });

    // Gross = 110000, perDayRate = 5000
    // earnedGrossToDate = 10 * 5000 = 50000
    // proRatedFixedDeductions = (10 / 22) * 11000 = 5000
    expect(result.perDayRate).toBe(5000);
    expect(result.earnedGrossToDate).toBe(50000);
    expect(result.earnedNetToDate).toBe(45000);
    expect(result.projectedMonthNet).toBe(99000);
  });

  it('never returns negative net salary even if deductions exceed gross', () => {
    const result = calculateMonthlySalary({
      baseSalary: 10000,
      hraAllowance: 0,
      otherAllowance: 0,
      pfDeduction: 8000,
      taxDeduction: 5000,
      workingDays: 20,
      workingDaysElapsed: 20,
      presentDays: 0,
      halfDays: 0,
      leaveDays: 0,
      explicitAbsentDays: 20,
    });

    expect(result.finalNetSalary).toBe(0);
    expect(result.earnedNetToDate).toBe(0);
    expect(result.projectedMonthNet).toBe(0);
  });
});
