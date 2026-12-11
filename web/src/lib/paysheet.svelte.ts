// Which card or bill the Pay sheet is open for. One sheet for the whole app, mounted once
// in +layout.svelte: the dashboard renders its views twice (desktop + routed), and two
// copies of a dialog would mean two sets of duplicate ids and two focus traps.
export type SheetTarget =
  | { kind: 'bill'; bank: string; month: string }
  | { kind: 'card'; card: string };

export const sheet = $state<{ target: SheetTarget | null }>({ target: null });

export function openBill(bank: string, month: string): void {
  sheet.target = { kind: 'bill', bank, month };
}

export function openCard(card: string): void {
  sheet.target = { kind: 'card', card };
}

export function closeSheet(): void {
  sheet.target = null;
}
