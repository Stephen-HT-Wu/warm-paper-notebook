import { describe, expect, it } from 'vitest';
import {
  formatNotebookHeaderDate,
  getDueStatus,
  getRelativeDateString,
  getTodayDateString,
  isValidDateString,
} from '../date';

describe('date utils', () => {
  describe('getTodayDateString', () => {
    it('formats local date as YYYY-MM-DD with zero padding', () => {
      const localDate = new Date(2026, 0, 5, 23, 59, 59);
      expect(getTodayDateString(localDate)).toBe('2026-01-05');
    });

    it('uses local calendar date rather than UTC date near midnight', () => {
      const earlyMorning = new Date(2026, 11, 26, 0, 5, 0);
      expect(getTodayDateString(earlyMorning)).toBe('2026-12-26');
    });
  });

  describe('getRelativeDateString', () => {
    it('computes past and future dates across month and year boundaries', () => {
      const dec31 = new Date(2026, 11, 31, 12, 0, 0);
      expect(getRelativeDateString(0, dec31)).toBe('2026-12-31');
      expect(getRelativeDateString(1, dec31)).toBe('2027-01-01');
      expect(getRelativeDateString(-31, dec31)).toBe('2026-11-30');
    });

    it('handles leap year February correctly', () => {
      const feb28 = new Date(2028, 1, 28, 12, 0, 0);
      expect(getRelativeDateString(1, feb28)).toBe('2028-02-29');
      expect(getRelativeDateString(2, feb28)).toBe('2028-03-01');
    });
  });

  describe('isValidDateString', () => {
    it('accepts valid YYYY-MM-DD dates and rejects invalid calendar dates', () => {
      expect(isValidDateString('2026-12-26')).toBe(true);
      expect(isValidDateString('2028-02-29')).toBe(true);
      expect(isValidDateString('2026-02-29')).toBe(false);
      expect(isValidDateString('2026-13-01')).toBe(false);
      expect(isValidDateString('2026-1-5')).toBe(false);
      expect(isValidDateString('not-a-date')).toBe(false);
    });
  });

  describe('getDueStatus', () => {
    const today = '2026-12-26';

    it('returns none when dueDate is null or invalid', () => {
      expect(getDueStatus(null, false, today)).toEqual({
        status: 'none',
        label: '',
        diffDays: null,
      });
      expect(getDueStatus('2026-02-30', false, today)).toEqual({
        status: 'none',
        label: '',
        diffDays: null,
      });
    });

    it('returns overdue status with Traditional Chinese day count for past uncompleted items', () => {
      expect(getDueStatus('2026-12-23', false, today)).toEqual({
        status: 'overdue',
        label: '已逾期 3 天',
        diffDays: -3,
      });
    });

    it('returns today status when due date equals today', () => {
      expect(getDueStatus('2026-12-26', false, today)).toEqual({
        status: 'today',
        label: '今天到期',
        diffDays: 0,
      });
    });

    it('returns upcoming labels for tomorrow, within a week, and farther dates', () => {
      expect(getDueStatus('2026-12-27', false, today)).toEqual({
        status: 'upcoming',
        label: '明天到期',
        diffDays: 1,
      });
      expect(getDueStatus('2026-12-30', false, today)).toEqual({
        status: 'upcoming',
        label: '4 天後',
        diffDays: 4,
      });
      expect(getDueStatus('2027-01-10', false, today)).toEqual({
        status: 'upcoming',
        label: '2027/1/10',
        diffDays: 15,
      });
    });

    it('suppresses overdue alarm when item is completed', () => {
      expect(getDueStatus('2026-12-20', true, today)).toEqual({
        status: 'none',
        label: '12/20',
        diffDays: -6,
      });
    });
  });

  describe('formatNotebookHeaderDate', () => {
    it('formats English date, Traditional Chinese date, and weekday', () => {
      const sample = new Date(2026, 11, 26, 9, 30, 0);
      expect(formatNotebookHeaderDate(sample)).toEqual({
        englishDate: 'Dec 26, 2026',
        zhDate: '2026 年 12 月 26 日',
        weekday: '星期六',
      });
    });
  });
});
