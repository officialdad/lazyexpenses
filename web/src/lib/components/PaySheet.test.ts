import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import PaySheet from './PaySheet.svelte';
import { app } from '$lib/data';
import { openBill, openCard, closeSheet, sheet } from '$lib/paysheet.svelte';
import { paid } from '$lib/paid.svelte';
import { toasts } from '$lib/toast.svelte';

const writeText = vi.fn();
let saved: { bills: typeof app.bills; cards: string[]; cardNumbers: Record<string, string> };

beforeEach(() => {
  saved = { bills: app.bills, cards: app.cards, cardNumbers: app.cardNumbers };
  app.bills = [
    { bank: 'cimb', statement_month: '2026-06', current_balance: 4197.06, payment_due_date: '2026-06-25', minimum_payment: null },
    { bank: 'rhb', statement_month: '2026-06', current_balance: -15, payment_due_date: '2026-06-28', minimum_payment: null }
  ];
  app.cards = ['cimb·0002', 'cimb·0003', 'rhb·0007', 'sc·0004'];
  app.cardNumbers = { 'cimb·0002': '1234567890120002', 'cimb·0003': '1234567890120003', 'rhb·0007': '1234567890120007' };
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  toasts.splice(0);
});

afterEach(() => {
  closeSheet();
  paid.keys.clear();
  paid.held.clear();
  Object.assign(app, saved);
});

const open = (f: () => void) => {
  const r = render(PaySheet);
  f();
  flushSync();
  return within(r.container.querySelector('dialog')!);
};

describe('PaySheet', () => {
  it('names the bill and lists EACH card of a multi-card bank with its own copy button', () => {
    const s = open(() => openBill('cimb', '2026-06'));
    s.getByRole('heading', { name: 'Pay CIMB' });
    s.getByText('RM4,197.06');
    s.getByRole('button', { name: 'Copy card number CIMB ···0002' });
    s.getByRole('button', { name: 'Copy card number CIMB ···0003' });
    s.getByRole('button', { name: /Copy amount 4197\.06 for CIMB/ });
    s.getByRole('button', { name: 'Mark paid' });
    // Nothing of another bank's cards leaks in.
    expect(s.queryByText(/0007/)).toBeNull();
  });

  it('copies the card tapped, and says which card and digits on the button and in the toast', async () => {
    const s = open(() => openBill('cimb', '2026-06'));
    s.getByRole('button', { name: 'Copy card number CIMB ···0003' }).click();
    await vi.waitFor(() => s.getByRole('button', { name: 'Copied card number CIMB ···0003' }));
    expect(writeText).toHaveBeenCalledWith('1234567890120003');
    s.getByText('1234 5678 9012 0003');
    // Only the tapped button turns green.
    expect(s.getByRole('button', { name: 'Copy card number CIMB ···0002' }).classList.contains('done')).toBe(false);
    expect(toasts.at(-1)).toMatchObject({ msg: 'Copied CIMB ···0003', detail: '1234 5678 9012 0003' });
  });

  it('copies the amount as plain digits', async () => {
    const s = open(() => openBill('cimb', '2026-06'));
    s.getByRole('button', { name: /Copy amount/ }).click();
    await vi.waitFor(() => expect(toasts.at(-1)).toMatchObject({ msg: 'Copied CIMB amount', detail: '4197.06' }));
    expect(writeText).toHaveBeenCalledWith('4197.06');
  });

  it('offers no amount and no Mark paid for a bill in credit (1.5.1)', () => {
    const s = open(() => openBill('rhb', '2026-06'));
    s.getByText('In credit');
    expect(s.queryByRole('button', { name: /amount/ })).toBeNull();
    expect(s.queryByRole('button', { name: /Mark/ })).toBeNull();
  });

  it('marks paid, closes, pins the row and offers Undo that reverses it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
    const s = open(() => openBill('cimb', '2026-06'));
    s.getByRole('button', { name: 'Mark paid' }).click();
    expect(sheet.target).toBeNull();
    expect(paid.has('cimb', '2026-06')).toBe(true);
    // Held with the state the list was sorted by, so the row does not move yet.
    expect(paid.held.get('cimb|2026-06')).toBe(false);
    const t = toasts.at(-1)!;
    expect(t.msg).toBe('Marked CIMB paid');
    expect(t.action?.label).toBe('Undo');
    t.action!.run();
    await vi.waitFor(() => expect(paid.has('cimb', '2026-06')).toBe(false));
    vi.restoreAllMocks();
  });

  it('opens for one card from Use next, with no bill lines', () => {
    const s = open(() => openCard('rhb·0007'));
    s.getByRole('heading', { name: 'RHB ···0007' });
    s.getByRole('button', { name: 'Copy card number RHB ···0007' });
    expect(s.queryByRole('button', { name: /Mark/ })).toBeNull();
    expect(s.queryByRole('button', { name: /amount/ })).toBeNull();
  });

  it('says a masked card has no number rather than hiding it', () => {
    app.bills = [{ bank: 'sc', statement_month: '2026-06', current_balance: 97.53, payment_due_date: '2026-06-25', minimum_payment: null }];
    const s = open(() => openBill('sc', '2026-06'));
    s.getByText(/···0004: the statement masks its number/);
    expect(s.queryByRole('button', { name: /card number/ })).toBeNull();
  });
});
