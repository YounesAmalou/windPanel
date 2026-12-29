<script lang="ts">
  import { onMount } from 'svelte';
  import type { Writable } from 'svelte/store';
  import { copyText } from '../lib/clipboard';
  import { stored } from '../lib/storage';
  import { serializeOverrides } from '../lib/theme-css';
  import { countOverrides, type ThemeSession } from '../lib/theme-session';
  import Logo from './Logo.svelte';
  import CssTab from './CssTab.svelte';
  import PresetsTab from './PresetsTab.svelte';
  import VariablesTab from './VariablesTab.svelte';

  type TabId = 'variables' | 'presets' | 'css';
  type Side = 'left' | 'right';
  type Props = {
    session: ThemeSession;
    open: Writable<boolean>;
    /** Sits inside its container instead of floating over the page. */
    inline?: boolean;
    tab?: TabId;
    /** The variable whose editor is open. */
    expanded?: string;
  };

  let { session, open, inline = false, tab = $bindable('variables'), expanded }: Props = $props();
  const { theme, overrides, canUndo } = $derived(session);

  const TABS: { id: TabId; label: string }[] = [
    { id: 'variables', label: 'Variables' },
    { id: 'presets', label: 'Presets' },
    { id: 'css', label: 'CSS' },
  ];
  const storedSide = stored<Side>('side', 'right');

  let panel: HTMLElement;
  let side = $state<Side>('right');
  let notice = $state('');
  let noticeTimer: number | undefined;
  let changes = $derived(countOverrides($overrides));
  let isOpen = $derived(inline || $open);

  onMount(() => {
    void storedSide.getValue().then((value) => (side = value));
  });

  // Escape should work right after opening, without clicking into the panel first.
  $effect(() => {
    if ($open && !inline) panel.focus({ preventScroll: true });
  });

  function notify(message: string): void {
    notice = message;
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => (notice = ''), 3000);
  }

  function switchSide(): void {
    side = side === 'right' ? 'left' : 'right';
    void storedSide.setValue(side);
  }

  async function copyChanges(): Promise<void> {
    if (await copyText(serializeOverrides($theme, $overrides))) return notify('Your changes are copied as CSS');
    tab = 'css';
    notify('Copying is blocked on this page. Select the text and copy it.');
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || inline) return;
    event.stopPropagation();
    open.set(false);
  }

  function onTabKey(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = TABS[(TABS.findIndex((item) => item.id === tab) + step + TABS.length) % TABS.length];
    if (!next) return;
    tab = next.id;
    panel.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  }
</script>

<div class={['wp', { inline, left: side === 'left', open: isOpen }]}>
  {#if !isOpen && changes > 0}
    <button
      class="handle"
      type="button"
      aria-label="Open WindPanel"
      title="Open WindPanel"
      onclick={() => open.set(true)}
    >
      {changes}
    </button>
  {/if}

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <section
    bind:this={panel}
    class="panel"
    aria-label="WindPanel theme editor"
    tabindex="-1"
    inert={!isOpen}
    {onkeydown}
  >
    <header>
      <Logo />
      <h2>WindPanel</h2>
      {#if !inline}
        <button
          class="icon"
          type="button"
          title="Move to the {side === 'right' ? 'left' : 'right'}"
          aria-label="Move panel to the {side === 'right' ? 'left' : 'right'}"
          onclick={switchSide}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"
            ><rect x="2" y="3" width="12" height="10" rx="2" /><path
              d={side === 'right' ? 'M6 3v10' : 'M10 3v10'}
            /></svg
          >
        </button>
        <button class="icon" type="button" title="Close (Esc)" aria-label="Close panel" onclick={() => open.set(false)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg>
        </button>
      {/if}
    </header>

    {#if $theme.modes.length > 1}
      <div class="segmented modes" role="group" aria-label="Theme mode">
        {#each $theme.modes as mode (mode.id)}
          <button type="button" aria-pressed={$theme.activeModeId === mode.id} onclick={() => session.setMode(mode.id)}>
            {mode.label}
          </button>
        {/each}
      </div>
    {/if}

    <div class="tabs" role="tablist" aria-label="Panel sections">
      {#each TABS as item (item.id)}
        <button
          type="button"
          role="tab"
          data-tab={item.id}
          aria-selected={tab === item.id}
          tabindex={tab === item.id ? 0 : -1}
          onclick={() => (tab = item.id)}
          onkeydown={onTabKey}
        >
          {item.label}
        </button>
      {/each}
    </div>

    <div class="content" role="tabpanel" aria-label={TABS.find((item) => item.id === tab)?.label}>
      {#if tab === 'variables'}
        <VariablesTab {session} bind:expanded />
      {:else if tab === 'presets'}
        <PresetsTab {session} {notify} />
      {:else}
        <CssTab {session} {notify} />
      {/if}
    </div>

    <footer>
      <span class="status" role="status">
        {notice || (changes === 0 ? 'No changes yet' : `${changes} ${changes === 1 ? 'change' : 'changes'}`)}
      </span>
      {#if !notice}
        <button class="btn" type="button" disabled={!$canUndo} onclick={session.undo}>Undo</button>
        <button class="btn" type="button" disabled={changes === 0} onclick={() => session.reset()}>Reset</button>
        <button class="btn primary" type="button" disabled={changes === 0} onclick={copyChanges}>Copy CSS</button>
      {/if}
    </footer>
  </section>
</div>

<style>
  /* Pixels throughout: rem would follow the font size of whatever page this opens on. */
  .wp {
    --wp-bg: light-dark(#ffffff, #141b1f);
    --wp-surface: light-dark(#ffffff, #2a363c);
    --wp-sunken: light-dark(#eff3f5, #1e282d);
    --wp-line: light-dark(#d5dee2, #35434a);
    --wp-text: light-dark(#17252b, #e9eff1);
    --wp-muted: light-dark(#54646c, #a3b2b9);
    --wp-accent: light-dark(#0d7480, #6bcbdd);
    --wp-accent-ink: light-dark(#ffffff, #06242a);
    --wp-danger: light-dark(#b3261e, #ff9d94);
    --wp-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

    position: fixed;
    inset: 12px 12px 12px auto;
    z-index: 2147483647;
    width: min(380px, calc(100vw - 24px));
    color: var(--wp-text);
    color-scheme: light dark;
    font:
      13px/1.45 ui-sans-serif,
      system-ui,
      sans-serif;
    letter-spacing: normal;
    pointer-events: none;
    text-align: left;
  }

  .left {
    inset: 12px auto 12px 12px;
  }

  .inline {
    position: static;
    width: 100%;
    height: 100%;
  }

  .panel {
    display: flex;
    overflow: hidden;
    height: 100%;
    flex-direction: column;
    border-radius: 14px;
    background: var(--wp-bg);
    outline: none;
    pointer-events: auto;
  }

  .wp:not(.inline) .panel {
    box-shadow:
      0 0 0 1px var(--wp-line),
      0 16px 48px rgb(8 20 26 / 0.24);
    transform: translateX(calc(100% + 16px));
    transition:
      transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1),
      visibility 0s 260ms;
    visibility: hidden;
  }

  .wp.left:not(.inline) .panel {
    transform: translateX(calc(-100% - 16px));
  }

  .wp.open:not(.inline) .panel {
    transform: none;
    transition-delay: 0s;
    visibility: visible;
  }

  .handle {
    position: absolute;
    top: 50%;
    right: -12px;
    min-width: 32px;
    padding: 12px 8px;
    border: 0;
    border-radius: 8px 0 0 8px;
    background: var(--wp-accent);
    color: var(--wp-accent-ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    pointer-events: auto;
  }

  .left .handle {
    right: auto;
    left: -12px;
    border-radius: 0 8px 8px 0;
  }

  header,
  footer {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
    padding: 12px 14px;
  }

  h2 {
    flex: 1;
    font-size: 15px;
    font-weight: 600;
  }

  .icon {
    display: grid;
    width: 30px;
    height: 30px;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: none;
    color: var(--wp-muted);
    cursor: pointer;
  }

  .icon:hover {
    background: var(--wp-sunken);
    color: var(--wp-text);
  }

  .modes {
    margin: 0 14px 8px;
  }

  .tabs {
    display: flex;
    flex: none;
    gap: 18px;
    padding: 0 14px;
  }

  .tabs button {
    padding: 6px 0 8px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--wp-muted);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }

  .tabs button:hover {
    color: var(--wp-text);
  }

  .tabs [aria-selected='true'] {
    border-color: var(--wp-accent);
    color: var(--wp-text);
  }

  .content {
    display: flex;
    overflow-y: auto;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    padding: 14px;
    overscroll-behavior: contain;
    scrollbar-color: var(--wp-line) transparent;
    scrollbar-width: thin;
  }

  footer {
    background: var(--wp-sunken);
  }

  .status {
    flex: 1;
    min-height: 30px;
    align-content: center;
    color: var(--wp-muted);
    font-variant-numeric: tabular-nums;
  }

  /* Shared by the tabs, and a reset for pages the panel is embedded in. */
  :where(.panel) :global {
    *,
    ::before,
    ::after {
      box-sizing: border-box;
    }

    h2,
    h3,
    p,
    ul {
      padding: 0;
      margin: 0;
      font-family: inherit;
      letter-spacing: normal;
      list-style: none;
    }

    h3 {
      font-size: 13px;
      font-weight: 600;
    }

    svg {
      width: 16px;
      height: 16px;
      flex: none;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 1.5;
    }

    :focus-visible {
      outline: 2px solid var(--wp-accent);
      outline-offset: 1px;
    }

    label {
      color: var(--wp-muted);
      font-size: 12px;
    }

    .field {
      width: 100%;
      min-width: 0;
      height: 32px;
      padding: 0 9px;
      border: 1px solid var(--wp-line);
      border-radius: 7px;
      background: var(--wp-surface);
      color: var(--wp-text);
      font: inherit;
      font-size: 13px;
    }

    .field::placeholder {
      color: var(--wp-muted);
      opacity: 1;
    }

    .field[type='number'] {
      appearance: textfield;
      font-variant-numeric: tabular-nums;
    }

    .btn {
      height: 30px;
      padding: 0 11px;
      border: 1px solid var(--wp-line);
      border-radius: 7px;
      background: var(--wp-surface);
      color: var(--wp-text);
      font: inherit;
      font-weight: 500;
      white-space: nowrap;
      cursor: pointer;
    }

    .btn:hover:not(:disabled) {
      border-color: var(--wp-muted);
    }

    .btn:active:not(:disabled) {
      translate: 0 1px;
    }

    .btn:disabled {
      color: var(--wp-muted);
      cursor: default;
      opacity: 0.6;
    }

    .btn.primary:not(:disabled) {
      border-color: transparent;
      background: var(--wp-accent);
      color: var(--wp-accent-ink);
    }

    .link {
      padding: 0;
      border: 0;
      background: none;
      color: var(--wp-muted);
      font: inherit;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }

    .link:hover {
      color: var(--wp-text);
    }

    .segmented {
      display: flex;
      flex: none;
      flex-wrap: wrap;
      gap: 2px;
      padding: 3px;
      border-radius: 9px;
      background: var(--wp-sunken);
    }

    .segmented button {
      flex: 1 0 auto;
      padding: 4px 9px;
      border: 0;
      border-radius: 6px;
      background: none;
      color: var(--wp-muted);
      font: inherit;
      font-weight: 500;
      cursor: pointer;
    }

    .segmented button:hover {
      color: var(--wp-text);
    }

    .segmented [aria-pressed='true'] {
      background: var(--wp-surface);
      box-shadow: 0 1px 2px rgb(8 20 26 / 0.16);
      color: var(--wp-text);
    }

    .content > * {
      flex-shrink: 0;
    }

    .empty {
      padding: 24px 0;
      color: var(--wp-muted);
      text-align: center;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .panel {
      transition: none !important;
    }
  }
</style>
