import { app } from '$lib/data';
import { prettyCard } from '$lib/cardpick';
import { amountForClipboard, copyToClipboard, groupDigits } from '$lib/cardnum';
import { toast } from '$lib/toast.svelte';

// The toast names the card and shows what went on the clipboard. A bare "Card number
// copied" let a copy of the wrong card pass unnoticed until the bank app took it.
const COPIED_MS = 4000;

function buzz(): void {
  // Android only: iOS Safari has no Vibration API, so iOS relies on the visual states.
  navigator.vibrate?.(10);
}

/** Copy one card's full number. False when the card has no number or the write failed. */
export async function copyCard(card: string): Promise<boolean> {
  const num = app.cardNumbers[card];
  if (!num) return false;
  const ok = await copyToClipboard(num);
  if (!ok) {
    toast('Could not copy', 'error');
    return false;
  }
  buzz();
  toast(`Copied ${prettyCard(card)}`, 'info', COPIED_MS, { detail: groupDigits(num) });
  return true;
}

/** Copy a bill's amount for the bank app's amount field. */
export async function copyAmount(bank: string, amount: number): Promise<boolean> {
  const text = amountForClipboard(amount);
  const ok = await copyToClipboard(text);
  if (!ok) {
    toast('Could not copy', 'error');
    return false;
  }
  buzz();
  toast(`Copied ${prettyCard(bank)} amount`, 'info', COPIED_MS, { detail: text });
  return true;
}
