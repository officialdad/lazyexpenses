<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { app } from '$lib/data';
  import { sheet, closeSheet } from '$lib/paysheet.svelte';
  import { sortBills, dueText } from '$lib/bills';
  import { prettyCard, todayMYT } from '$lib/cardpick';
  import { bankColor, CARD_ICON } from '$lib/banks';
  import { cardsOfBank, groupDigits, amountForClipboard } from '$lib/cardnum';
  import { copyCard, copyAmount } from '$lib/copy';
  import { paid } from '$lib/paid.svelte';
  import { toast } from '$lib/toast.svelte';
  import { rm } from '$lib/fmt';

  // Long enough to read the toast and reach Undo with a thumb.
  const UNDO_MS = 5000;

  let dlg = $state<HTMLDialogElement>();

  const t = $derived(sheet.target);
  const bank = $derived(t ? (t.kind === 'bill' ? t.bank : t.card.split('·')[0]) : '');
  // Read live from app.bills + paid, so Mark paid inside the sheet updates its own label.
  const bill = $derived.by(() => {
    if (t?.kind !== 'bill') return null;
    const b = app.bills.find((x) => x.bank === t.bank && x.statement_month === t.month);
    return b ? sortBills([b], todayMYT(), paid.keys)[0] : null;
  });
  // A bill is per bank and one bank can issue several cards: list each, labelled.
  const cards = $derived(t ? (t.kind === 'bill' ? cardsOfBank(t.bank, app.cards) : [t.card]) : []);
  const title = $derived(t?.kind === 'card' ? prettyCard(t.card) : `Pay ${prettyCard(bank)}`);
  const amount = $derived(bill?.owed && bill.current_balance != null ? bill.current_balance : null);

  // Which button shows its "Copied" state; one at a time, so the green lands on the
  // button just tapped and nowhere else.
  let copiedId = $state<string | null>(null);
  // The modal makes the page behind inert, toast region included, so the sheet carries
  // its own live region for a screen reader.
  let said = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  function flash(id: string, words: string) {
    copiedId = id;
    said = words;
    clearTimeout(timer);
    timer = setTimeout(() => (copiedId = null), 2000);
  }

  $effect(() => {
    if (!dlg) return;
    if (t && !dlg.open) {
      copiedId = null;
      said = '';
      // jsdom (the unit tests) has no showModal; the attribute is the same visible state.
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    } else if (!t && dlg.open) {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    }
  });

  async function onCopyCard(card: string) {
    if (await copyCard(card)) flash(card, `Copied ${prettyCard(card)}`);
  }

  async function onCopyAmount() {
    if (amount != null && (await copyAmount(bank, amount))) flash('amount', `Copied ${prettyCard(bank)} amount`);
  }

  function togglePaid() {
    if (!bill) return;
    const { bank: b, statement_month: m } = bill;
    const was = bill.paid;
    // Pin the row before the toggle, so the list behind does not re-sort under the thumb.
    paid.hold(b, m, UNDO_MS);
    void paid.toggle(b, m);
    closeSheet();
    toast(`Marked ${prettyCard(b)} ${was ? 'unpaid' : 'paid'}`, 'info', UNDO_MS, {
      action: {
        label: 'Undo',
        run: () => {
          paid.hold(b, m, UNDO_MS);
          void paid.toggle(b, m);
        }
      }
    });
  }
</script>

<!-- Native <dialog> + showModal: focus trap, Escape and an inert page behind, for free.
     A tap on the backdrop lands on the dialog element itself and closes it. -->
<dialog
  bind:this={dlg}
  class="paysheet"
  aria-labelledby="paysheet-title"
  style="--bank:{bankColor(bank)}"
  onclose={closeSheet}
  onclick={(e) => {
    if (e.target === dlg) closeSheet();
  }}
>
  {#if t}
    <div class="sheetbody">
      <div class="flex items-start gap-3">
        <span class="shrink-0 pt-1" style="color:var(--bank)"><Icon name={CARD_ICON} size={28} /></span>
        <div class="flex-1 min-w-0">
          <h2 id="paysheet-title" class="text-lg font-bold truncate" style="color:var(--text)">{title}</h2>
          {#if bill}
            {#if amount != null}
              <div class="tnum text-2xl font-extrabold" style="color:var(--text)">{rm(amount, true)}</div>
            {/if}
            <div class="text-[13px] tnum" style="color:var(--muted)">{dueText(bill)}</div>
          {/if}
        </div>
        <button type="button" class="sheetclose" aria-label="Close" onclick={closeSheet}>
          <Icon name="close" size={22} />
        </button>
      </div>

      <div class="mt-3 flex flex-col gap-2">
        {#each cards as card, i (card)}
          {@const num = app.cardNumbers[card]}
          {@const done = copiedId === card}
          {#if num}
            <!-- svelte-ignore a11y_autofocus -->
            <button
              type="button"
              class="sheetbtn"
              class:done
              autofocus={i === 0}
              aria-label="{done ? 'Copied' : 'Copy'} card number {prettyCard(card)}"
              onclick={() => onCopyCard(card)}
            >
              <Icon name={done ? 'check' : 'content-copy'} size={20} />
              <!-- The digits show only once copied: they are the proof of WHICH number the
                   clipboard now holds, on a line of their own so they never wrap mid-number. -->
              <span class="flex flex-col">
                <span>{done ? 'Copied' : 'Copy'} card ···{card.split('·')[1]}</span>
                {#if done}<small class="tnum digits">{groupDigits(num)}</small>{/if}
              </span>
            </button>
          {:else}
            <p class="sheetnote">Card ···{card.split('·')[1]}: the statement masks its number.</p>
          {/if}
        {/each}

        {#if amount != null}
          <button
            type="button"
            class="sheetbtn"
            class:done={copiedId === 'amount'}
            aria-label="{copiedId === 'amount' ? 'Copied' : 'Copy'} amount {amountForClipboard(amount)} for {prettyCard(bank)}"
            onclick={onCopyAmount}
          >
            <Icon name={copiedId === 'amount' ? 'check' : 'content-copy'} size={20} />
            <span>{copiedId === 'amount' ? 'Copied' : 'Copy'} amount</span>
            <small class="tnum">{amountForClipboard(amount)}</small>
          </button>
        {/if}

        {#if bill?.owed}
          <!-- Set apart from the copy buttons: this one changes saved state, they do not. -->
          <button
            type="button"
            class="sheetbtn mt-3"
            aria-pressed={bill.paid}
            onclick={togglePaid}
          >
            <Icon name="check" size={20} />
            <span>{bill.paid ? 'Mark unpaid' : 'Mark paid'}</span>
          </button>
        {/if}
      </div>
      <p class="sr-only" aria-live="polite">{said}</p>
    </div>
  {/if}
</dialog>

<style>
  .paysheet {
    margin: auto auto 0;
    width: 100%;
    max-width: 28rem;
    max-height: 90dvh;
    padding: 0;
    border: 0;
    border-top: 4px solid var(--bank);
    background: var(--surface);
    color: var(--text);
  }
  .paysheet::backdrop {
    background: rgb(0 0 0 / 0.6);
  }
  .sheetbody {
    padding: 16px 16px calc(20px + env(safe-area-inset-bottom));
  }
  .sheetclose {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border: 1px solid var(--divider2);
    background: transparent;
    color: var(--muted);
    cursor: pointer;
  }
  .sheetbtn {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 52px;
    padding: 6px 14px;
    border: 1px solid var(--divider2);
    background: transparent;
    color: var(--text);
    font-weight: 700;
    font-size: 15px;
    text-align: left;
    cursor: pointer;
  }
  .sheetbtn small {
    margin-left: auto;
    font-weight: 400;
    font-size: 13px;
    color: var(--muted);
  }
  .sheetbtn small.digits {
    margin-left: 0;
  }
  .sheetbtn.done,
  .sheetbtn.done small {
    border-color: var(--ok);
    color: var(--ok);
  }
  .sheetnote {
    font-size: 13px;
    color: var(--muted);
    padding: 4px 2px;
  }
  .sheetclose:focus-visible,
  .sheetbtn:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
