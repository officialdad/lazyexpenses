<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { app } from '$lib/data';
  import { prettyCard } from '$lib/cardpick';
  import { copyCard } from '$lib/copy';

  let { card }: { card: string } = $props();

  // Only cards whose statement printed the number unmasked have an entry; a masked card
  // (SC's `5520-40XX-XXXX-XXXX`) has none, and then this renders nothing at all.
  const num = $derived(app.cardNumbers[card] ?? '');

  // The tapped button itself turns green for a moment, so the eye lands on WHICH copy
  // fired, not only on a toast at the bottom of the screen.
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    if (!(await copyCard(card))) return;
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 2000);
  }
</script>

{#if num}
  <!-- 44x44 as its own box, no hit area outside it: the old 18px icon
       grew a 46px `::before` that overlapped the next row's, and the later row won. -->
  <button
    type="button"
    class="cardcopy"
    class:copied
    onclick={copy}
    aria-label="{copied ? 'Copied' : 'Copy'} full card number for {prettyCard(card)}"
    title="Copy full card number"
  >
    <Icon name={copied ? 'check' : 'content-copy'} size={18} />
  </button>
{/if}

<style>
  .cardcopy {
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
  .cardcopy:hover {
    color: var(--text);
  }
  .cardcopy.copied {
    border-color: var(--ok);
    color: var(--ok);
  }
  .cardcopy:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
