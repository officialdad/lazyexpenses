import type { Bill } from './types';

export interface BillRow extends Bill {
  days: number | null;
  urgent: boolean;
  paid: boolean;
  /** False when the statement asks for no money: a zero or credit (negative) balance. */
  owed: boolean;
}

/** Red when strictly fewer than this many days remain (so 0/1/2 days and overdue are urgent; 3+ is not). */
export const URGENT_DAYS = 3;

/** Whole days from `today` to `due` (both 'YYYY-MM-DD'). Negative = overdue; null if `due` is null. */
export function daysUntil(due: string | null, today: string): number | null {
  if (!due) return null;
  const [ty, tm, td] = today.split('-').map(Number);
  const [dy, dm, dd] = due.split('-').map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  const d = Date.UTC(dy, dm - 1, dd);
  return Math.round((d - t) / 86_400_000);
}

/** True unless the balance is zero or in credit. The bank still prints a due date on such
 *  a statement (HSBC prints a credit balance as 0.00, CIMB/Alliance with CR), so the date
 *  alone says nothing about whether money is owed. A null balance is unknown, so it stays owed. */
export function owes(b: Bill): boolean {
  return b.current_balance == null || b.current_balance > 0;
}

/** Annotate bills with days-until + urgent + paid, sorted unpaid-first then by due date
 *  ascending (null due dates last). Bills with nothing to pay sink with the paid ones.
 *  `paidKeys` holds `bank|statement_month` keys. */
export function sortBills(bills: Bill[], today: string, paidKeys?: ReadonlySet<string>): BillRow[] {
  return bills
    .map((b) => {
      const days = daysUntil(b.payment_due_date, today);
      const paid = paidKeys?.has(`${b.bank}|${b.statement_month}`) ?? false;
      const owed = owes(b);
      // #85: paid clears urgent here, not per-caller — the red status line reads off it.
      // A statement with nothing to pay is cleared the same way.
      return { ...b, days, urgent: !paid && owed && days !== null && days < URGENT_DAYS, paid, owed };
    })
    .sort((a, b) => {
      const doneA = a.paid || !a.owed;
      const doneB = b.paid || !b.owed;
      if (doneA !== doneB) return doneA ? 1 : -1; // paid and nothing-to-pay bills sink
      if (a.days === null) return b.days === null ? 0 : 1;
      if (b.days === null) return -1;
      return a.days - b.days;
    });
}
