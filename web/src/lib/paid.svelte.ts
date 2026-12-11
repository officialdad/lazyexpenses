import { base } from '$app/paths';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { toast } from './toast.svelte';
import { FRESH } from './fresh';

// Server-backed (cross-device) paid-bill state. Persisted in paid.json on the PVC,
// kept OUT of app.json (the pipeline regenerates app.json and would clobber it).
const GET = base + '/data/paid.json'; // served from the PVC in prod; static [] locally
const POST = base + '/api/paid';

const key = (bank: string, sm: string) => `${bank}|${sm}`;

const _keys = new SvelteSet<string>();
// key -> the paid state the list was SORTED with before a toggle. While a key sits here
// sortBills keeps the row in its old slot, so a toggle never slides another card's bill
// under the thumb. Released when the Undo toast closes.
const _held = new SvelteMap<string, boolean>();
const _release = new Map<string, ReturnType<typeof setTimeout>>();

export const paid = {
  /** Reactive set of `bank|statement_month` keys — consumed by sortBills. */
  get keys(): SvelteSet<string> {
    return _keys;
  },

  /** Keys whose row order is pinned, with the paid state to sort them by. */
  get held(): SvelteMap<string, boolean> {
    return _held;
  },

  /** Pin a bill's row where it is for `ms`. A second hold on the same key keeps the
   *  first sort state, so a quick Undo lands the row back exactly where it was. */
  hold(bank: string, sm: string, ms: number): void {
    const k = key(bank, sm);
    if (!_held.has(k)) _held.set(k, _keys.has(k));
    clearTimeout(_release.get(k));
    _release.set(
      k,
      setTimeout(() => {
        _held.delete(k);
        _release.delete(k);
      }, ms)
    );
  },

  has(bank: string, sm: string): boolean {
    return _keys.has(key(bank, sm));
  },

  /** Hydrate from the server. Never throws; leaves the set empty on any failure. */
  async load(f: typeof fetch = fetch): Promise<void> {
    try {
      const res = await f(GET, FRESH);
      if (!res.ok) return;
      const arr = (await res.json()) as string[];
      _keys.clear();
      for (const k of arr) _keys.add(k);
    } catch {
      /* offline / no server — stay empty */
    }
  },

  /** Optimistically toggle, then persist; revert if the write fails. */
  async toggle(bank: string, sm: string, f: typeof fetch = fetch): Promise<void> {
    const k = key(bank, sm);
    const want = !_keys.has(k);
    if (want) _keys.add(k);
    else _keys.delete(k);
    try {
      const res = await f(POST, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: k, paid: want })
      });
      if (!res.ok) throw new Error(`paid HTTP ${res.status}`);
    } catch {
      toast('Couldn’t save — check your connection', 'error');
      if (want) _keys.delete(k);
      else _keys.add(k); // revert
    }
  }
};
