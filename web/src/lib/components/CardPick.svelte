<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import CardCopy from '$lib/components/CardCopy.svelte';
  import { app } from '$lib/data';
  import { rankCards, prettyCard, todayMYT, type CardRank } from '$lib/cardpick';
  import { bankColor, CARD_ICON } from '$lib/banks';
  import { openCard } from '$lib/paysheet.svelte';

  let today = $state<string | null>(null);
  onMount(() => { today = todayMYT(); });

  const ranked = $derived<CardRank[]>(
    today
      ? rankCards({ cards: app.cards, cycles: app.cycles, rows: app.rows, months: app.months, today, nonSpend: app.nonSpend })
      : []
  );
  const top = $derived(ranked[0] ?? null);
  const bankOf = (c: string) => c.split('·')[0];
</script>

<section aria-label="Which card to use next" class="border p-3" style="border-color:var(--divider)">
  <h2 class="text-xs uppercase tracking-widest mb-3" style="color:var(--muted)">Use next</h2>

  {#if !today}
    <p class="text-xs" style="color:var(--muted)">…</p>
  {:else if !top}
    <p class="text-xs" style="color:var(--muted)">No card data yet.</p>
  {:else}
    <div class="flex items-center gap-3 p-3 mb-3" style="background:var(--surface3)">
      <span class="shrink-0" style="color:{bankColor(bankOf(top.card))}"><Icon name={CARD_ICON} size={28} /></span>
      <div class="min-w-0">
        <b class="block text-base font-extrabold truncate" style="color:var(--text)">{prettyCard(top.card)}</b>
        <small style="color:var(--muted)">{top.why}</small>
      </div>
      <span class="ml-auto"><CardCopy card={top.card} /></span>
    </div>
    <!-- Each card is one 44px row, 8px apart. A row with a printed number opens the Pay
         sheet for that card alone; the old 18px copy icons sat 28px apart and their
         enlarged hit areas overlapped, so a low tap copied the next card down. -->
    <ul class="text-sm flex flex-col gap-2">
      {#each ranked as c (c.card)}
        {@const has = !!app.cardNumbers[c.card]}
        <li>
          <svelte:element
            this={has ? 'button' : 'div'}
            type={has ? 'button' : undefined}
            class="pickrow"
            class:act={has}
            aria-label={has ? `${prettyCard(c.card)}, ${c.runwayDays} days runway: copy card number` : undefined}
            onclick={has ? () => openCard(c.card) : undefined}
            role={has ? undefined : 'group'}
          >
            <span class="shrink-0" style="color:{bankColor(bankOf(c.card))}"><Icon name={CARD_ICON} size={18} /></span>
            <span class="flex-1 min-w-0 truncate" style="color:var(--text)">{prettyCard(c.card)}</span>
            <span class="tnum text-[12px] shrink-0" style="color:var(--muted)">{c.runwayDays}d</span>
            <span class="block w-16 h-2 shrink-0" style="background:var(--divider)">
              <span class="block h-2" style="width:{Math.round(c.share * 100)}%;background:var(--accent)"></span>
            </span>
            <span class="w-5 shrink-0 inline-flex justify-end" style="color:var(--muted)">
              {#if has}<Icon name="content-copy" size={16} />{/if}
            </span>
          </svelte:element>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .pickrow {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    padding: 0 8px;
    border: 1px solid transparent;
    background: transparent;
    font: inherit;
    text-align: left;
  }
  .pickrow.act {
    border-color: var(--divider2);
    cursor: pointer;
  }
  .pickrow.act:hover {
    border-color: var(--muted);
  }
  .pickrow:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
