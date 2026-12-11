<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { base } from '$app/paths';
  import { meta, loadAppData, login } from '$lib/data';
  import { paid } from '$lib/paid.svelte';
  import { waivers } from '$lib/waivers.svelte';
  import { cats } from '$lib/cats.svelte';
  import { net, initNet } from '$lib/net.svelte';
  import { initPush } from '$lib/push.svelte';
  import { makeResumeRefresher } from '$lib/refresh';
  import BottomNav from '$lib/components/BottomNav.svelte';
  import TopBar from '$lib/components/TopBar.svelte';
  import Dashboard from '$lib/components/Dashboard.svelte';
  import Toast from '$lib/components/Toast.svelte';
  import PaySheet from '$lib/components/PaySheet.svelte';
  import Skeleton from '$lib/components/Skeleton.svelte';
  import SyncStatus from '$lib/components/SyncStatus.svelte';
  import SearchOverlay from '$lib/components/SearchOverlay.svelte';
  import Setup from '$lib/components/Setup.svelte';
  let { children } = $props();

  // Runtime fetch — client-only (onMount never runs during prerender, so the static
  // shell ships the skeleton; data hydrates here).
  // initPush() here and not in BillsDue: both the mobile and desktop subtrees mount at
  // every width, so the panel renders twice and would probe the browser twice.
  // #118: data loaded once here and never again meant an installed PWA resumed from the
  // background rendered whatever it fetched on the day it was last opened. app.html
  // already re-checks the SHELL on resume (#67); this is the same move for the DATA.
  onMount(() => {
    initNet(); loadAppData(); paid.load(); waivers.load(); cats.load(); initPush();
    const onResume = makeResumeRefresher();
    const onVis = () => { if (document.visibilityState === 'visible') onResume(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  });

  // Password gate (#51): the server 401s the data routes when APP_PASSWORD is set, and
  // loadAppData turns that into meta.status === 'auth'. One form, one cookie, no route.
  // Routes the desktop Dashboard already renders as anchored sections. Anything else
  // (/settings, #40) is a plain page the shell renders at every width.
  const DASHBOARD_ROUTES = ['/', '/trends', '/cuts', '/fees'];
  // `base` is '' in the real deployment and '/lazyexpenses' in the GitHub Pages demo, so
  // page.url.pathname carries it and a bare '/trends' comparison would never match there.
  const route = $derived(page.url.pathname.slice(base.length) || '/');
  // A non-empty base means the GitHub Pages demo build (BASE_PATH=/lazyexpenses); the
  // container serves the real app at /. No second flag to keep in sync with the first.
  const DEMO = base !== '';

  // #87: one content scale, owned by the layout rather than by each leaf. Full-bleed with
  // px-4 on a phone — a 448px cap gutters a 600px window — then a 768px cap that holds all
  // the way up, because a single-column form stretched to the desktop grid's 7xl is
  // unreadable. The desktop Dashboard keeps its own max-w-7xl: it is a multi-column grid,
  // not a column, and TopBar is sized to match it.
  const WIDTH = 'mx-auto px-4 md:max-w-3xl';
  // The auth and error screens keep their own narrow cap instead: they are standalone
  // full-page states with no shell around them, same as <Setup first={true} />, and a
  // one-field form centred in 768px of nothing reads worse than a 448px column.

  let pw = $state('');
  let pwError = $state('');
  let busy = $state(false);
  async function unlock(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    pwError = '';
    const ok = await login(pw);
    busy = false;
    if (!ok) { pwError = 'Wrong password'; return; }
    pw = '';
    await loadAppData();
    paid.load();
    waivers.load();
    cats.load();
  }
</script>
<svelte:head><title>lazyexpenses</title><meta name="theme-color" content="#030201" /></svelte:head>

<!-- The GitHub Pages demo is static: every POST route (/api/*, /ingest) 404s there, so
     Settings, mark-paid and Remind me all fail with a toast. Say so once, up top, rather
     than letting each one read as broken. -->
{#if DEMO}
  <p class="px-4 py-2 text-center text-xs font-bold" style="background:var(--surface);color:var(--muted)">
    Demo on invented statements. Nothing saves here —
    <a href="https://github.com/officialdad/lazyexpenses" class="underline" style="color:var(--accent)">run your own</a>
  </p>
{/if}

<!-- App-wide overlays, available in every state (loading/error/ready). -->
<Toast />
<PaySheet />
<SearchOverlay />

{#if meta.status === 'ready'}
  <!-- #86: ONE width-responsive shell — TopBar above 1024px, BottomNav below it, and
       children() rendered EXACTLY ONCE between them. /settings used to render on its own
       above a dual subtree and so had no navigation at any width; it cannot simply join
       that subtree either, because both halves mount at every width and duplicate element
       ids mean every <label for> in Setup binds to whichever copy the browser saw first.
       IMPORTANT: the width toggles MUST stay display:none (lg:hidden / hidden lg:block).
       Do NOT switch to visibility:hidden or opacity:0 — only display:none removes the
       inert subtree from the accessibility tree.
       #94: `sticky` belongs on THIS wrapper, not on TopBar's own <header>. A sticky
       element is clamped to its parent's box, and the header is the wrapper's entire
       content — one header tall, so zero scroll range, so it scrolled away. -->
  <div class="hidden lg:block sticky top-0 z-20"><TopBar /></div>

  {#if DASHBOARD_ROUTES.includes(route)}
    <!-- Desktop renders all four views as anchored sections instead of the routed one, so
         this pair really does mount twice at every width. That is fine for charts (and the
         all-time aggregates are precomputed once in data.svelte.ts, so it costs no
         compute); it is only a form that cannot survive it. -->
    <main class="{WIDTH} pb-24 pt-4 lg:hidden">
      <div class="mb-2 flex items-center justify-end gap-3">
        <!-- #66: the Settings link that used to sit here is now a BottomNav tab. -->
        <SyncStatus />
      </div>
      {@render children()}
    </main>
    <div class="hidden lg:block"><Dashboard /></div>
  {:else}
    <!-- A plain page (/settings) brings its own <main>, so this wrapper is a div. -->
    <div class="{WIDTH} pb-24 lg:pb-0">{@render children()}</div>
  {/if}

  <div class="lg:hidden"><BottomNav /></div>
{:else if meta.status === 'auth'}
  <main class="mx-auto max-w-md px-4 py-16 text-center">
    <p class="text-base font-bold">Password required</p>
    <p class="mt-2 text-sm" style="color:var(--muted)">This app is locked. Enter the password it was set up with.</p>
    <form class="mt-4 flex flex-col gap-3" onsubmit={unlock}>
      <label class="sr-only" for="app-password">Password</label>
      <input
        id="app-password"
        type="password"
        autocomplete="current-password"
        bind:value={pw}
        class="px-3 py-2 text-sm"
        style="background:var(--surface);color:var(--text);border:1px solid var(--border-strong)"
      />
      <button
        type="submit"
        disabled={busy}
        class="px-4 py-2 text-sm font-bold disabled:opacity-60"
        style="background:var(--accent);border:1px solid var(--accent);color:var(--accent-ink)"
      >{busy ? 'Checking…' : 'Unlock'}</button>
    </form>
    {#if pwError}<p class="mt-3 text-sm font-bold" style="color:var(--danger-text)">{pwError}</p>{/if}
  </main>
{:else if meta.status === 'setup'}
  <!-- #40: an empty volume is not an error, it is the state onboarding exists for.
       This used to be a 404 and a blank page.
       #94: desktop gets the shell too, in its `bare` form — brand and the cog, nothing
       that reads `app`. No BottomNav and no section tabs here on purpose: every other
       route is empty until the first statement lands, so tabs would be five dead links.
       Mobile first-run keeps the full-page Setup it already had. -->
  <div class="hidden lg:block sticky top-0 z-20"><TopBar bare /></div>
  <Setup first={true} />
{:else if meta.status === 'error'}
  <main class="mx-auto max-w-md px-4 py-16 text-center">
    {#if !net.online}
      <p class="text-base font-bold" style="color:var(--danger-text)">You're offline</p>
      <p class="mt-2 text-sm" style="color:var(--muted)">No cached copy yet — reconnect to load your data.</p>
    {:else}
      <p class="text-base font-bold" style="color:var(--danger-text)">Couldn't load data</p>
      <p class="mt-2 text-sm" style="color:var(--muted)">{meta.error}</p>
    {/if}
    <button
      class="mt-4 px-4 py-2 text-sm font-bold"
      style="background:var(--accent);border:1px solid var(--accent);color:var(--accent-ink)"
      onclick={() => loadAppData()}
    >Retry</button>
  </main>
{:else}
  <Skeleton />
{/if}
