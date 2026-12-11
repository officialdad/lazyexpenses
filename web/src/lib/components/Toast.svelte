<script lang="ts">
  import { toasts, dismiss } from '$lib/toast.svelte';
</script>

<!-- Always-present live region so inserted messages are announced. Sits above the
     mobile bottom nav; pointer-events-none so toasts never block taps underneath. Only an
     action button opts back in, so Undo is tappable while the rest still lets taps through. -->
<div
  class="fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 pointer-events-none"
  aria-live="polite"
>
  {#each toasts as t (t.id)}
    <div
      class="w-full max-w-md border px-4 py-2 text-sm shadow-lg flex items-center gap-3"
      role={t.kind === 'error' ? 'alert' : 'status'}
      style="background:var(--surface3);border-color:var(--divider2);color:{t.kind === 'error'
        ? 'var(--danger-text)'
        : 'var(--text)'}"
    >
      <div class="flex-1 min-w-0 {t.action ? 'text-left' : 'text-center'}">
        <div class="font-bold">{t.msg}</div>
        {#if t.detail}
          <div class="tnum" style="color:var(--muted)">{t.detail}</div>
        {/if}
      </div>
      {#if t.action}
        {@const act = t.action}
        <button
          type="button"
          class="toastact pointer-events-auto shrink-0 font-bold cursor-pointer bg-transparent border-0 px-3"
          style="color:var(--accent);min-height:44px;min-width:44px"
          onclick={() => {
            act.run();
            dismiss(t.id);
          }}
        >
          {act.label}
        </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .toastact:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
