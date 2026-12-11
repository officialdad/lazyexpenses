import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/svelte';
import BillsDue from './BillsDue.svelte';
import type { Bill } from '$lib/types';
import { app } from '$lib/data';
import { push } from '$lib/push.svelte';
import { paid } from '$lib/paid.svelte';
import { sheet, closeSheet } from '$lib/paysheet.svelte';

const bill = (bank: string, due: string | null, bal: number | null = 100): Bill => ({
  bank,
  statement_month: '2026-06',
  current_balance: bal,
  payment_due_date: due,
  minimum_payment: null,
});

describe('BillsDue', () => {
  it('renders one row per bill, soonest first, with the urgent due styled red', () => {
    const bills = [bill('cimb', '2026-06-25'), bill('sc', '2026-06-23')];
    const { container, getByText } = render(BillsDue, { props: { bills, today: '2026-06-22' } });
    expect(container.querySelector('section[aria-label="Bills due"]')).toBeTruthy();
    const items = container.querySelectorAll('li');
    expect(items.length).toBe(2);
    // sc is due in 1 day -> sorted first AND urgent
    expect(items[0].textContent).toContain('SC');
    // Check urgent state via data-urgent attribute (stable, not dependent on computed color)
    expect(items[0].querySelector('[data-urgent="true"]')).toBeTruthy();
    // The soonest (urgent) row should show its day suffix
    expect(items[0].querySelector('[data-urgent="true"]')!.textContent).toContain('1d');
    // cimb is due in 3 days -> not urgent
    expect(items[1].querySelector('[data-urgent="false"]')).toBeTruthy();
    getByText(/CIMB/);
  });

  // #85: paid used to only dim + sink the row; the status line went on shouting.
  it('drops the red Overdue line once a bill is paid, and never prints a negative day count', () => {
    paid.keys.add('sc|2026-06');
    try {
      const { container } = render(BillsDue, {
        props: { bills: [bill('sc', '2026-06-17')], today: '2026-06-22' }
      });
      const status = container.querySelector('li [data-urgent]')!;
      expect(status.getAttribute('data-urgent')).toBe('false');
      expect(status.textContent).not.toContain('Overdue');
      expect(status.textContent).not.toContain('-5d');
      expect(container.querySelector('li [style*="--danger-text"]')).toBeNull();
    } finally {
      paid.keys.clear();
    }
  });

  // A statement in credit still prints a due date; it must not read as a bill to pay.
  it('shows a zero or credit balance as nothing to pay: no red, no Overdue, no Pay', () => {
    const { container } = render(BillsDue, {
      props: { bills: [bill('hsbc', '2026-06-23', 0), bill('cimb', '2026-06-17', -15)], today: '2026-06-22' }
    });
    const items = [...container.querySelectorAll('li')];
    const by = Object.fromEntries(items.map((li) => [li.textContent!.includes('HSBC') ? 'hsbc' : 'cimb', li]));
    expect(by.hsbc.textContent).toContain('Nothing to pay');
    expect(by.hsbc.textContent).toContain('RM0.00');
    expect(by.cimb.textContent).toContain('In credit');
    expect(by.cimb.textContent).toContain('RM15.00 CR');
    expect(by.cimb.textContent).not.toContain('-RM');
    for (const li of items) {
      expect(li.textContent).not.toContain('Overdue');
      expect(li.querySelector('[data-urgent="true"]')).toBeNull();
      expect(li.querySelector('[style*="--danger-text"]')).toBeNull();
      expect(li.querySelector('.paybtn')).toBeNull();
    }
  });

  // The Pay sheet: one action per bill, so no two cards' copy buttons share the list.
  describe('the Pay button', () => {
    afterEach(() => {
      closeSheet();
      paid.keys.clear();
    });

    it('gives each owed bill exactly one Pay button and no copy button', () => {
      const { container } = render(BillsDue, {
        props: { bills: [bill('cimb', '2026-06-25'), bill('rhb', '2026-06-28')], today: '2026-06-22' }
      });
      for (const li of container.querySelectorAll('li')) {
        expect(li.querySelectorAll('button').length).toBe(1);
        expect(li.querySelector('.paybtn')).toBeTruthy();
        expect(li.querySelector('.cardcopy')).toBeNull();
      }
    });

    it('opens the sheet for THAT bill, named in its label', () => {
      const { getByRole } = render(BillsDue, {
        props: { bills: [bill('cimb', '2026-06-25'), bill('rhb', '2026-06-28')], today: '2026-06-22' }
      });
      getByRole('button', { name: 'Pay RHB' }).click();
      expect(sheet.target).toEqual({ kind: 'bill', bank: 'rhb', month: '2026-06' });
    });

    it('keeps a paid bill tappable, so the sheet can undo it', () => {
      paid.keys.add('cimb|2026-06');
      const { getByRole } = render(BillsDue, { props: { bills: [bill('cimb', '2026-06-25')], today: '2026-06-22' } });
      const btn = getByRole('button', { name: /CIMB paid/ });
      expect(btn.textContent).toContain('Paid');
      expect(btn.getAttribute('style') ?? '').not.toContain('opacity');
    });
  });

  it('shows a placeholder when there are no bills', () => {
    const { getByText } = render(BillsDue, { props: { bills: [], today: '2026-06-22' } });
    getByText('No bills yet.');
  });

  // #64: the control used to be underlined 11px text whose only icon was an emoji.
  describe('the reminder control', () => {
    // Pictographic emoji (incl. the old 🔔) live above the BMP or in the misc-symbols block.
    const NO_EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const BELL_OFF = 'M-off';
    const BELL_ON = 'M-on';
    beforeEach(() => {
      app.icons['bell-outline'] = BELL_OFF;
      app.icons['bell-ring'] = BELL_ON;
    });
    afterEach(() => {
      push.status = 'unknown';
      push.note = '';
    });

    const paths = (c: HTMLElement) =>
      [...c.querySelectorAll('button.remindbtn path')].map((p) => p.getAttribute('d'));

    it('renders a button carrying the MDI bell-outline path, and no emoji anywhere', () => {
      push.status = 'off';
      const { container, getByRole } = render(BillsDue, { props: { bills: [], today: '2026-06-22' } });
      const btn = getByRole('button', { name: /remind me/i });
      expect(btn.getAttribute('aria-pressed')).toBe('false');
      expect(paths(container)).toEqual([BELL_OFF]);
      expect(container.textContent).not.toMatch(NO_EMOJI);
    });

    it('swaps to bell-ring once on, and stays a pressed toggle', () => {
      push.status = 'on';
      const { container, getByRole } = render(BillsDue, { props: { bills: [], today: '2026-06-22' } });
      expect(getByRole('button', { name: /reminders on/i }).getAttribute('aria-pressed')).toBe('true');
      expect(paths(container)).toEqual([BELL_ON]);
      expect(container.textContent).not.toMatch(NO_EMOJI);
    });

    it('shows the note instead of the button when the browser said no', () => {
      push.status = 'denied';
      push.note = 'Notifications are blocked for this site';
      const { container, getByText } = render(BillsDue, { props: { bills: [], today: '2026-06-22' } });
      expect(container.querySelector('button.remindbtn')).toBeNull();
      getByText(/blocked for this site/);
    });
  });
});
