import type { Bill } from './types';

export interface BillRow extends Bill {
  days: number | null;
  urgent: boolean;
  paid: boolean;
  /** False when the statement asks for no money: a zero or credit (negative) balance. */
  owed: boolean;
  /** `paid` as the list is ordered by: the pre-toggle state while the row is held. */
  sortPaid: boolean;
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
 *  `paidKeys` holds `bank|statement_month` keys. `held` maps a key to the paid state to
 *  SORT by, so a just-toggled row keeps its slot while its Undo is on screen. */
export function sortBills(
  bills: Bill[],
  today: string,
  paidKeys?: ReadonlySet<string>,
  held?: ReadonlyMap<string, boolean>
): BillRow[] {
  return bills
    .map((b) => {
      const days = daysUntil(b.payment_due_date, today);
      const k = `${b.bank}|${b.statement_month}`;
      const paid = paidKeys?.has(k) ?? false;
      const sortPaid = held?.get(k) ?? paid;
      const owed = owes(b);
      // #85: paid clears urgent here, not per-caller — the red status line reads off it.
      // A statement with nothing to pay is cleared the same way.
      return { ...b, days, urgent: !paid && owed && days !== null && days < URGENT_DAYS, paid, owed, sortPaid };
    })
    .sort((a, b) => {
      const doneA = a.sortPaid || !a.owed;
      const doneB = b.sortPaid || !b.owed;
      if (doneA !== doneB) return doneA ? 1 : -1; // paid and nothing-to-pay bills sink
      if (a.days === null) return b.days === null ? 0 : 1;
      if (b.days === null) return -1;
      return a.days - b.days;
    });
}

/** One-line status for a bill, the same words the Bills due row prints. */
export function dueText(b: BillRow): string {
  if (!b.owed) return b.current_balance != null && b.current_balance < 0 ? 'In credit' : 'Nothing to pay';
  if (b.paid) return 'Paid';
  if (b.days != null && b.days < 0) return 'Overdue';
  if (b.days === 0) return 'due today';
  if (!b.payment_due_date) return 'no due date';
  return `due ${b.payment_due_date}` + (b.days != null && b.days > 0 ? ` · ${b.days}d` : '');
}
