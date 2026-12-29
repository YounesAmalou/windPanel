<script lang="ts">
  import { toCssColor } from '../lib/color';
  import { DEFAULT_MODE_ID, getActiveMode, getMode, groupThemeVariables } from '../lib/theme';
  import type { ThemeSession } from '../lib/theme-session';
  import ValueEditor, { editorKind, type EditorKind } from './ValueEditor.svelte';

  type Props = {
    session: ThemeSession;
    /** The variable whose editor is open. */
    expanded?: string;
  };

  let { session, expanded = $bindable() }: Props = $props();
  const { theme, pageTheme, overrides } = $derived(session);

  let search = $state('');
  let collapsed = $state<Record<string, boolean>>({});

  let mode = $derived(getActiveMode($theme));
  let changed = $derived($overrides[mode.id] ?? {});
  let groups = $derived(
    groupThemeVariables($theme.variables.filter((variable) => variable.includes(search.trim().toLowerCase()))),
  );

  /** Modes such as .dark often define only part of the theme and inherit the rest. */
  function inherited(variable: string): string {
    return getMode($theme, DEFAULT_MODE_ID)?.values[variable] ?? '';
  }

  function valueOf(variable: string): string {
    return mode.values[variable] || inherited(variable);
  }

  function partnerOf(variable: string): { name: string; value: string } | undefined {
    const candidates = variable.endsWith('foreground')
      ? [variable.replace(/-?foreground$/, '') || 'background', 'background']
      : [variable === 'background' ? 'foreground' : `${variable}-foreground`];
    const name = candidates.find((candidate) => candidate !== variable && valueOf(candidate));
    return name ? { name, value: valueOf(name) } : undefined;
  }

  function isInvalid(kind: EditorKind, value: string): boolean {
    if (!value.trim() || value.includes('var(')) return false;
    if (kind === 'color') return !CSS.supports('color', toCssColor(value));
    return kind === 'shadow' && !CSS.supports('box-shadow', value);
  }
</script>

<input
  class="field search"
  type="search"
  placeholder="Search variables"
  aria-label="Search variables"
  bind:value={search}
/>

{#each groups as group (group.id)}
  {const open = $derived(Boolean(search) || !collapsed[group.id])}
  <section>
    <h3>
      <button type="button" aria-expanded={open} onclick={() => (collapsed[group.id] = !collapsed[group.id])}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
        {group.label}
      </button>
    </h3>

    {#if open}
      <ul>
        {#each group.variables as variable (variable)}
          {const value = $derived(valueOf(variable))}
          {const kind = $derived(editorKind(variable, value))}
          {const isOpen = $derived(expanded === variable)}
          <li class={{ open: isOpen }}>
            <div class="row">
              <button
                class="preview"
                type="button"
                disabled={kind === 'text'}
                aria-expanded={isOpen}
                aria-label="Edit {variable}"
                onclick={() => (expanded = isOpen ? undefined : variable)}
              >
                {#if kind === 'color'}
                  <span class="chip"><i style:background={toCssColor(value)}></i></span>
                {:else if kind === 'font'}
                  <span class="chip plain" style:font-family={value}>Ag</span>
                {:else if kind === 'shadow'}
                  <span class="chip plain"><i class="box" style:box-shadow={value}></i></span>
                {:else if kind === 'length'}
                  <span class="chip plain"><i class="corner" style:border-top-left-radius={value}></i></span>
                {:else}
                  <span class="chip plain"></span>
                {/if}
              </button>

              <label>
                <span class="name">{variable}</span>
                <input
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  value={mode.values[variable] ?? ''}
                  placeholder={inherited(variable) || 'not set'}
                  aria-invalid={isInvalid(kind, value)}
                  oninput={(event) => session.setValue(mode.id, variable, event.currentTarget.value)}
                  onblur={(event) => {
                    if (!event.currentTarget.value.trim() && variable in changed) session.reset(mode.id, variable);
                  }}
                />
              </label>

              {#if variable in changed}
                <button
                  class="reset"
                  type="button"
                  title="Reset {variable}"
                  aria-label="Reset {variable}"
                  onclick={() => session.reset(mode.id, variable)}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3v4h4M3.5 7A5 5 0 1 1 3 9.5" /></svg>
                </button>
              {/if}
            </div>

            {#if isOpen}
              <div class="editor">
                <ValueEditor
                  {kind}
                  {value}
                  like={getMode($pageTheme, mode.id)?.values[variable] || inherited(variable)}
                  partner={partnerOf(variable)}
                  onchange={(next) => session.setValue(mode.id, variable, next)}
                />
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{:else}
  <p class="empty">No variable matches “{search}”.</p>
{/each}

<style>
  .search {
    margin-bottom: 8px;
  }

  h3 button {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 6px;
    padding: 12px 0 6px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  h3 svg {
    transition: rotate 160ms ease;
  }

  h3 [aria-expanded='true'] svg {
    rotate: 90deg;
  }

  li {
    border-radius: 8px;
  }

  li.open {
    margin: 4px 0;
    background: var(--wp-sunken);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 6px;
    border-radius: 8px;
  }

  li:not(.open) .row:hover {
    background: var(--wp-sunken);
  }

  .preview {
    flex: none;
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: none;
    color: inherit;
    cursor: pointer;
  }

  .preview:disabled {
    cursor: default;
  }

  .chip {
    display: grid;
    overflow: hidden;
    width: 34px;
    height: 34px;
    place-items: center;
    border-radius: 7px;
    background: repeating-conic-gradient(#b8c2c7 0 25%, #fff 0 50%) 0 0 / 10px 10px;
    box-shadow: 0 0 0 1px var(--wp-line);
  }

  .chip i {
    width: 100%;
    height: 100%;
  }

  .chip.plain {
    background: var(--wp-surface);
    font-size: 15px;
  }

  .chip .box {
    width: 16px;
    height: 16px;
    border-radius: 3px;
    background: #fff;
    outline: 1px solid rgb(0 0 0 / 0.12);
  }

  .chip .corner {
    width: 18px;
    height: 18px;
    margin: 10px 0 0 10px;
    border: solid var(--wp-accent);
    border-width: 2px 0 0 2px;
  }

  label {
    display: grid;
    flex: 1;
    min-width: 0;
  }

  .name {
    color: var(--wp-text);
    font-size: 13px;
    font-weight: 500;
  }

  label input {
    width: 100%;
    padding: 1px 4px;
    margin-left: -4px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--wp-muted);
    font: 12px/1.4 var(--wp-mono);
    text-overflow: ellipsis;
  }

  label input::placeholder {
    color: var(--wp-muted);
    font-style: italic;
    opacity: 1;
  }

  label input:focus {
    background: var(--wp-surface);
    color: var(--wp-text);
  }

  label input[aria-invalid='true'] {
    color: var(--wp-danger);
    text-decoration: underline wavy;
    text-underline-offset: 3px;
  }

  .reset {
    display: grid;
    flex: none;
    width: 28px;
    height: 28px;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--wp-accent);
    cursor: pointer;
  }

  .reset:hover {
    background: var(--wp-surface);
  }

  .editor {
    padding: 8px 10px 12px;
  }
</style>
