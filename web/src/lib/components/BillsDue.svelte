<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import CardCopy from '$lib/components/CardCopy.svelte';
  import { app } from '$lib/data';
  import { sortBills } from '$lib/bills';
  import { prettyCard, todayMYT } from '$lib/cardpick';
  import { bankColor, CARD_ICON } from '$lib/banks';
  import { paid } from '$lib/paid.svelte';
  import { push, togglePush } from '$lib/push.svelte';
  import { rm } from '$lib/fmt';
  import type { Bill } from '$lib/types';

  let { bills = app.bills, today = todayMYT() }: { bills?: Bill[]; today?: string } = $props();
  const rows = $derived(sortBills(bills, today, paid.keys));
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
          style="border-color:var(--divider); opacity:{b.paid ? 0.45 : 1}"
        >
          <span class="shrink-0" style="color:{bankColor(b.bank)}"><Icon name={CARD_ICON} size={20} /></span>

          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1">
              <span class="truncate font-bold" style="color:var(--text)">{prettyCard(b.bank)}</span>
              <CardCopy card={b.bank} size={14} />
            </div>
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

          <div class="shrink-0 text-right">
            <div class="tnum" style="color:var(--text);{b.paid ? 'text-decoration:line-through' : ''}">
              {#if b.current_balance == null}—{:else if b.current_balance < 0}{rm(-b.current_balance, true)} CR{:else}{rm(b.current_balance, true)}{/if}
            </div>
            {#if b.minimum_payment != null}
              <div class="tnum text-[11px]" style="color:var(--muted)">min {rm(b.minimum_payment, true)}</div>
            {/if}
          </div>

          {#if b.owed}
            <button
              type="button"
              class="paidbtn shrink-0 text-[11px] underline cursor-pointer bg-transparent border-0 p-0"
              style="color:{b.paid ? 'var(--muted)' : 'var(--accent)'}"
              aria-pressed={b.paid}
              aria-label="{b.paid ? 'Mark unpaid' : 'Mark paid'}: {prettyCard(b.bank)}"
              onclick={() => paid.toggle(b.bank, b.statement_month)}
            >
              {b.paid ? '✓ Paid' : 'Mark paid'}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .remindbtn:focus-visible,
  .paidbtn:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .paidbtn {
    position: relative;
  }
  .paidbtn::before {
    content: '';
    position: absolute;
    inset: -14px;
  }
</style>
