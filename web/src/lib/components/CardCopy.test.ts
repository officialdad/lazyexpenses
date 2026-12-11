import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render } from '@testing-library/svelte';
import CardCopy from './CardCopy.svelte';
import { app } from '$lib/data';
import { toasts } from '$lib/toast.svelte';

beforeEach(() => {
  app.cardNumbers = {};
});

describe('CardCopy', () => {
  it('renders nothing when the card has no full number (masked statement)', () => {
    const { container } = render(CardCopy, { props: { card: 'sc·0004' } });
    expect(container.querySelector('button.cardcopy')).toBeNull();
  });

  it('renders a copy button, labelled with the masked card, when a number is available', () => {
    app.cardNumbers = { 'maybank·0001': '1234567890120001' };
    const { container } = render(CardCopy, { props: { card: 'maybank·0001' } });
    const btn = container.querySelector('button.cardcopy');
    expect(btn).toBeTruthy();
    expect(btn!.getAttribute('aria-label')).toContain('Maybank ···0001');
  });

  // A bare "Card number copied" let a copy of the wrong card pass unnoticed.
  it('names the card and shows the copied digits, on the button and in the toast', async () => {
    app.cardNumbers = { 'rhb·0007': '1234567890120007' };
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { container } = render(CardCopy, { props: { card: 'rhb·0007' } });
    const btn = container.querySelector('button.cardcopy') as HTMLButtonElement;
    btn.click();
    await vi.waitFor(() => expect(btn.classList.contains('copied')).toBe(true));
    expect(writeText).toHaveBeenCalledWith('1234567890120007');
    expect(btn.getAttribute('aria-label')).toBe('Copied full card number for RHB ···0007');
    const t = toasts.at(-1)!;
    expect(t.msg).toBe('Copied RHB ···0007');
    expect(t.detail).toBe('1234 5678 9012 0007');
  });
});
