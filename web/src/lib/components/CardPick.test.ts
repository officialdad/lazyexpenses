import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import CardPick from './CardPick.svelte';
import { app } from '$lib/data';
import { sheet, closeSheet } from '$lib/paysheet.svelte';

describe('CardPick', () => {
  it('renders the section heading and a recommended card after mount', async () => {
    const { container, findAllByText } = render(CardPick);
    expect(container.querySelector('section[aria-label="Which card to use next"]')).toBeTruthy();
    // onMount resolves today -> a real card label (masked) appears
    const items = await findAllByText(/···/);
    expect(items.length).toBeGreaterThan(0);
  });

  // Rows used to be 28px apart with 46px copy hit areas: a low tap copied the NEXT card.
  // Now a whole row is the one target, and it opens the sheet for that card alone.
  it('makes each card with a printed number one row button that opens its own sheet', async () => {
    const { container, findAllByRole } = render(CardPick);
    await findAllByRole('button');
    const rows = [...container.querySelectorAll('ul li')];
    expect(rows.length).toBe(app.cards.length);
    for (const li of rows) {
      const btn = li.querySelector('button.pickrow');
      expect(li.querySelector('.cardcopy')).toBeNull();
      const card = app.cards.find((c) => li.textContent!.includes(c.split('·')[1]))!;
      expect(!!btn).toBe(!!app.cardNumbers[card]);
      if (btn) {
        (btn as HTMLButtonElement).click();
        expect(sheet.target).toEqual({ kind: 'card', card });
      }
    }
    closeSheet();
  });
});
