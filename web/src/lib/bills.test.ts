import { describe, it, expect } from 'vitest';
import { daysUntil, dueText, owes, sortBills, URGENT_DAYS } from './bills';
import type { Bill } from './types';

const bill = (bank: string, due: string | null, bal: number | null = 100): Bill => ({
  bank,
  statement_month: '2026-06',
  current_balance: bal,
  payment_due_date: due,
  minimum_payment: null,
});

describe('daysUntil', () => {
  it('counts whole days from today to the due date', () => {
    expect(daysUntil('2026-06-25', '2026-06-22')).toBe(3);
    expect(daysUntil('2026-06-22', '2026-06-22')).toBe(0);
  });
  it('is negative when overdue and null when there is no due date', () => {
    expect(daysUntil('2026-06-20', '2026-06-22')).toBe(-2);
    expect(daysUntil(null, '2026-06-22')).toBe(null);
  });
  it('spans month boundaries correctly', () => {
    expect(daysUntil('2026-07-01', '2026-06-29')).toBe(2);
  });
});

describe('sortBills', () => {
  it('orders by due date ascending with null due dates last', () => {
    const bills = [bill('cimb', '2026-06-25'), bill('hsbc', null), bill('sc', '2026-06-23')];
    const out = sortBills(bills, '2026-06-22');
    expect(out.map((b) => b.bank)).toEqual(['sc', 'cimb', 'hsbc']);
    expect(out.map((b) => b.days)).toEqual([1, 3, null]);
  });
  it('flags urgent strictly under 3 days (and overdue), not at 3', () => {
    const bills = [bill('a', '2026-06-24'), bill('b', '2026-06-25'), bill('c', '2026-06-20')];
    const by = Object.fromEntries(sortBills(bills, '2026-06-22').map((b) => [b.bank, b.urgent]));
    expect(by['a']).toBe(true);   // 2 days -> urgent
    expect(by['b']).toBe(false);  // exactly 3 days -> not urgent
    expect(by['c']).toBe(true);   // overdue -> urgent
    expect(URGENT_DAYS).toBe(3);
  });
  it('never marks a null due date urgent', () => {
    const out = sortBills([bill('x', null)], '2026-06-22');
    expect(out[0].urgent).toBe(false);
  });
  it('sinks paid bills to the bottom regardless of due date, and flags them', () => {
    const bills = [bill('cimb', '2026-06-25'), bill('sc', '2026-06-23'), bill('hsbc', '2026-06-24')];
    const out = sortBills(bills, '2026-06-22', new Set(['sc|2026-06'])); // sc soonest-due but paid
    expect(out.map((b) => b.bank)).toEqual(['hsbc', 'cimb', 'sc']); // unpaid by days, paid last
    expect(out.find((b) => b.bank === 'sc')!.paid).toBe(true);
    expect(out.find((b) => b.bank === 'cimb')!.paid).toBe(false);
  });
  it('never marks a paid bill urgent, however overdue (#85)', () => {
    const out = sortBills([bill('a', '2026-06-17')], '2026-06-22', new Set(['a|2026-06']));
    expect(out[0].days).toBe(-5);
    expect(out[0].urgent).toBe(false);
  });
  // A Mark paid used to sink its row at once, sliding the next card's bill under the
  // thumb: a quick second tap then marked the wrong card. A held key sorts by its old state.
  it('keeps a just-toggled bill in its slot while it is held, and still reports it paid', () => {
    const bills = [bill('cimb', '2026-06-25'), bill('rhb', '2026-06-28')];
    const paidNow = new Set(['cimb|2026-06']);
    const held = new Map([['cimb|2026-06', false]]);
    const out = sortBills(bills, '2026-06-22', paidNow, held);
    expect(out.map((b) => b.bank)).toEqual(['cimb', 'rhb']);
    expect(out[0].paid).toBe(true);
    expect(sortBills(bills, '2026-06-22', paidNow).map((b) => b.bank)).toEqual(['rhb', 'cimb']);
  });
  it('defaults paid=false when no paidKeys passed (back-compat)', () => {
    expect(sortBills([bill('a', '2026-06-25')], '2026-06-22')[0].paid).toBe(false);
  });

  // A credit statement still carries a due date: HSBC prints its balance as 0.00, CIMB with CR.
  it('never marks a zero or credit balance urgent, and sinks it below bills that are owed', () => {
    const bills = [bill('hsbc', '2026-06-23', 0), bill('cimb', '2026-06-17', -15), bill('sc', '2026-06-30')];
    const out = sortBills(bills, '2026-06-22');
    expect(out.map((b) => b.bank)).toEqual(['sc', 'cimb', 'hsbc']);
    expect(out.filter((b) => b.urgent)).toEqual([]);
    expect(out.map((b) => b.owed)).toEqual([true, false, false]);
  });
});

describe('owes', () => {
  it('is false only for a known zero or negative balance', () => {
    expect(owes(bill('a', '2026-06-23', 0))).toBe(false);
    expect(owes(bill('a', '2026-06-23', -0.01))).toBe(false);
    expect(owes(bill('a', '2026-06-23', 0.01))).toBe(true);
    expect(owes(bill('a', '2026-06-23', null))).toBe(true);
  });
});

describe('dueText', () => {
  const row = (b: Bill, paid: string[] = []) => sortBills([b], '2026-06-22', new Set(paid))[0];
  it('says what the Bills due row says', () => {
    expect(dueText(row(bill('a', '2026-06-25')))).toBe('due 2026-06-25 · 3d');
    expect(dueText(row(bill('a', '2026-06-22')))).toBe('due today');
    expect(dueText(row(bill('a', '2026-06-20')))).toBe('Overdue');
    expect(dueText(row(bill('a', null)))).toBe('no due date');
    expect(dueText(row(bill('a', '2026-06-20'), ['a|2026-06']))).toBe('Paid');
    expect(dueText(row(bill('a', '2026-06-25', -5)))).toBe('In credit');
    expect(dueText(row(bill('a', '2026-06-25', 0)))).toBe('Nothing to pay');
  });
});
