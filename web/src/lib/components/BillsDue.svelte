<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { app } from '$lib/data';
  import { sortBills } from '$lib/bills';
  import { prettyCard, todayMYT } from '$lib/cardpick';
  import { bankColor, CARD_ICON } from '$lib/banks';
  import { paid } from '$lib/paid.svelte';
  import { push, togglePush } from '$lib/push.svelte';
  import { openBill } from '$lib/paysheet.svelte';
  import { rm } from '$lib/fmt';
  import type { Bill } from '$lib/types';

  let { bills = app.bills, today = todayMYT() }: { bills?: Bill[]; today?: string } = $props();
  const rows = $derived(sortBills(bills, today, paid.keys, paid.held));
</script>

<section aria-label="Bills due" class="border p-3" style="border-color:var(--divider)">
  <div class="mb-3 flex items-center gap-2">
    <h2 class="text-xs uppercase tracking-widest flex-1" style="color:var(--muted)">Bills due</h2>
    <!-- #39: asked HERE, next to the bills, rather than on first paint — the permission
         prompt only makes sense once you can see what it would remind you about. -->
    {#if push.status === 'off' || push.status === 'on' || push.status === 'busy'}
      {@const on = push.status === 'on'}
      <!-- #64: a real button, not underlined 11px text. This panel is the last thing on
           Overview, so the one control that turns reminders on has to be the loudest thing
           in its header or nobody finds it. Filled while off (the action), outlined once on
           (a state you can undo). The icon is MDI via Icon.svelte like every other icon —
           the old bell was the app's only emoji, i.e. the only glyph in a font we don't ship. -->
      <button
        type="button"
        class="remindbtn inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
        style={on
          ? 'background:transparent;border-color:var(--divider2);color:var(--muted)'
          : 'background:var(--accent);border-color:var(--accent);color:var(--accent-ink)'}
        aria-pressed={on}
        disabled={push.status === 'busy'}
        onclick={() => togglePush()}
      >
        <Icon name={on ? 'bell-ring' : 'bell-outline'} size={14} />
        {push.status === 'busy' ? 'Working…' : on ? 'Reminders on' : 'Remind me'}
      </button>
    {/if}
  </div>
  {#if push.note}
    <p class="mb-3 text-[11px]" style="color:var(--muted)">{push.note}</p>
  {/if}
  {#if !rows.length}
    <p class="text-xs" style="color:var(--muted)">No bills yet.</p>
  {:else}
    <ul class="text-sm">
      {#each rows as b (b.bank)}
        {@const over = b.urgent && b.days != null && b.days < 0}
        <li
          class="flex items-center gap-3 py-2 border-b"
          style="border-color:var(--divider)"
        >
          <!-- A paid bill dims its details, never its button: the button is how you undo. -->
          <span class="shrink-0" style="color:{bankColor(b.bank)};opacity:{b.paid ? 0.45 : 1}"><Icon name={CARD_ICON} size={20} /></span>

          <div class="flex-1 min-w-0" style="opacity:{b.paid ? 0.45 : 1}">
            <div class="truncate font-bold" style="color:var(--text)">{prettyCard(b.bank)}</div>
            <div
              class="flex items-center gap-1 text-[12px] tnum"
              style="color:{over || b.urgent ? 'var(--danger-text)' : 'var(--muted)'}"
              data-urgent={b.urgent}
            >
              {#if !b.owed}
                {b.current_balance != null && b.current_balance < 0 ? 'In credit' : 'Nothing to pay'}
              {:else if over}
                <span class="inline-flex" style="color:var(--danger-text)"><Icon name="alert-circle" size={13} /></span>Overdue
              {:else if b.urgent && b.days === 0}
                due today
              {:else if b.payment_due_date}
                {b.payment_due_date}{#if b.days != null && b.days > 0} · {b.days}d{/if}
              {:else}
                no due date
              {/if}
            </div>
          </div>

          <div class="shrink-0 text-right" style="opacity:{b.paid ? 0.45 : 1}">
            <div class="tnum" style="color:var(--text);{b.paid ? 'text-decoration:line-through' : ''}">
              {#if b.current_balance == null}—{:else if b.current_balance < 0}{rm(-b.current_balance, true)} CR{:else}{rm(b.current_balance, true)}{/if}
            </div>
            {#if b.minimum_payment != null}
              <div class="tnum text-[11px]" style="color:var(--muted)">min {rm(b.minimum_payment, true)}</div>
            {/if}
          </div>

          <!-- One action per bill, opening a sheet for that one card: copy, amount and
               Mark paid all live there, so no two cards' copy buttons share the screen. -->
          {#if b.owed}
            <button
              type="button"
              class="paybtn shrink-0"
              class:paid={b.paid}
              aria-label={b.paid ? `${prettyCard(b.bank)} paid: open to copy or undo` : `Pay ${prettyCard(b.bank)}`}
              onclick={() => openBill(b.bank, b.statement_month)}
            >
              {#if b.paid}<Icon name="check" size={16} />Paid{:else}<Icon name="bank-transfer" size={16} />Pay{/if}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .remindbtn:focus-visible,
  .paybtn:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .paybtn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 72px;
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
  }
  .paybtn.paid {
    border-color: var(--divider2);
    background: transparent;
    color: var(--muted);
  }
</style>
