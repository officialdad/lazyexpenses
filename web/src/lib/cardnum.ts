/** Clipboard write, with a fallback for origins where `navigator.clipboard` is absent.
 *
 *  This app is often reached over plain-HTTP LAN or a tailnet host, and the async
 *  Clipboard API only exists in a secure context (HTTPS or localhost) — so on those
 *  origins `navigator.clipboard` is undefined. The `execCommand('copy')` path covers
 *  them. Returns true on success, false if both paths fail; never throws. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to execCommand (permission denied, not focused, …)
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** `1234567890120003` -> `1234 5678 9012 0003`: the toast shows the copied digits so the
 *  user reads WHICH number is on the clipboard before leaving for the bank app. */
export function groupDigits(num: string): string {
  return num.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** The amount as a bank app's amount field accepts it: no `RM`, no thousands comma. */
export function amountForClipboard(n: number): string {
  return n.toFixed(2);
}

/** Every card of one bank, in `app.cards` order. A bill is per bank, and a bank can issue
 *  several cards (CIMB ···0002 and ···0003), so the Pay sheet lists each one. */
export function cardsOfBank(bank: string, cards: readonly string[]): string[] {
  return cards.filter((c) => c.split('·')[0] === bank);
}
