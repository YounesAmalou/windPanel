<script lang="ts">
  import { onMount } from 'svelte';
  import { toCssColor } from '../lib/color';
  import {
    createPresetFromDocument,
    BUNDLED_PRESETS,
    normalizePreset,
    presetValuesFor,
    userPresetsStorage,
    type ThemePreset,
  } from '../lib/presets';
  import { getActiveMode, type ThemeModeDefinition } from '../lib/theme';
  import { countOverrides, type ThemeSession } from '../lib/theme-session';

  type Props = { session: ThemeSession; notify: (message: string) => void };

  let { session, notify }: Props = $props();
  const { theme, pageTheme, overrides } = $derived(session);

  const SWATCHES = ['primary', 'secondary', 'accent', 'muted', 'border'];

  let userPresets = $state<ThemePreset[]>([]);
  /** The preset being renamed, or 'new' while naming the current theme. */
  let naming = $state<string>();
  let name = $state('');
  let deleted = $state<ThemePreset>();

  let mode = $derived(getActiveMode($theme));
  let presets = $derived([...userPresets, ...BUNDLED_PRESETS]);

  onMount(() => {
    const load = (items: unknown) => {
      userPresets = (Array.isArray(items) ? items : []).flatMap((item) => normalizePreset(item) ?? []);
    };
    void userPresetsStorage.getValue().then(load);
    return userPresetsStorage.watch(load);
  });

  async function save(next: ThemePreset[], message: string): Promise<void> {
    userPresets = next;
    await userPresetsStorage.setValue($state.snapshot(next) as ThemePreset[]);
    notify(message);
  }

  function apply(preset: ThemePreset, modes: ThemeModeDefinition[]): void {
    // Written against the page's own values, so its colour notation is kept.
    session.setValues(
      Object.fromEntries(
        modes.map((item) => [
          item.id,
          presetValuesFor(preset, $pageTheme.modes.find((page) => page.id === item.id) ?? item),
        ]),
      ),
    );
  }

  function isApplied(values: Record<string, string>): boolean {
    return Object.entries(values).every(([variable, value]) => mode.values[variable] === value);
  }

  function startNaming(id: string, current: string): void {
    naming = id;
    name = current;
  }

  async function finishNaming(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const id = naming;
    const label = name.trim();
    if (!id || !label) return;

    naming = undefined;
    if (id === 'new') await save([createPresetFromDocument($theme, label), ...userPresets], `Saved “${label}”`);
    else
      await save(
        userPresets.map((item) => (item.id === id ? { ...item, name: label } : item)),
        'Renamed',
      );
  }

  async function remove(preset: ThemePreset): Promise<void> {
    deleted = $state.snapshot(preset) as ThemePreset;
    await save(
      userPresets.filter((item) => item.id !== preset.id),
      `Deleted “${preset.name}”`,
    );
  }

  async function restore(): Promise<void> {
    if (!deleted) return;
    const preset = deleted;
    deleted = undefined;
    await save([preset, ...userPresets], `Restored “${preset.name}”`);
  }

  function focus(input: HTMLInputElement): void {
    input.select();
  }
</script>

{#snippet nameForm(action: string)}
  <form onsubmit={finishNaming}>
    <input class="field" aria-label="Preset name" placeholder="Preset name" bind:value={name} {@attach focus} />
    <button class="btn primary" type="submit" disabled={!name.trim()}>{action}</button>
    <button class="btn" type="button" onclick={() => (naming = undefined)}>Cancel</button>
  </form>
{/snippet}

{#if naming === 'new'}
  {@render nameForm('Save')}
{:else}
  <button class="btn wide" type="button" onclick={() => startNaming('new', 'My theme')}
    >Save this theme as a preset</button
  >
{/if}

{#if deleted}
  <p class="undo">Deleted “{deleted.name}”. <button class="link" type="button" onclick={restore}>Restore</button></p>
{/if}

<ul>
  <li>
    {@render card(
      "This page's own theme",
      mode.id in $overrides ? ($pageTheme.modes.find((item) => item.id === mode.id)?.values ?? {}) : mode.values,
      countOverrides($overrides) === 0,
      () => session.reset(),
    )}
  </li>
  {#each presets as preset (preset.id)}
    {const values = $derived(presetValuesFor(preset, $pageTheme.modes.find((item) => item.id === mode.id) ?? mode))}
    <li>
      {#if naming === preset.id}
        {@render nameForm('Rename')}
      {:else}
        {@render card(preset.name, values, isApplied(values), () => apply(preset, $theme.modes))}
        <div class="actions">
          {#if $theme.modes.length > 1}
            <button class="link" type="button" onclick={() => apply(preset, [mode])}>Only in {mode.label}</button>
          {/if}
          {#if preset.source === 'user'}
            <button class="link" type="button" onclick={() => startNaming(preset.id, preset.name)}>Rename</button>
            <button class="link" type="button" onclick={() => remove(preset)}>Delete</button>
          {/if}
        </div>
      {/if}
    </li>
  {/each}
</ul>

{#snippet card(label: string, values: Record<string, string>, applied: boolean, onclick: () => void)}
  <button
    class="card"
    type="button"
    aria-pressed={applied}
    style:background={toCssColor(values.background ?? '')}
    style:color={toCssColor(values.foreground ?? '')}
    style:font-family={values['font-heading'] || values['font-sans']}
    {onclick}
  >
    <span class="title">{label}</span>
    <span class="swatches">
      {#each SWATCHES as swatch (swatch)}
        <i style:background={toCssColor(values[swatch] ?? '')} style:border-radius="min({values.radius || '6px'}, 11px)"
        ></i>
      {/each}
    </span>
    {#if applied}
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.5 3.5L13 5" /></svg>
    {/if}
  </button>
{/snippet}

<style>
  .wide {
    width: 100%;
  }

  form {
    display: flex;
    gap: 6px;
  }

  ul {
    display: grid;
    gap: 12px;
    margin-top: 12px;
  }

  .undo {
    margin-top: 10px;
    color: var(--wp-muted);
  }

  .card {
    display: grid;
    width: 100%;
    grid-template-columns: 1fr auto;
    gap: 14px 8px;
    padding: 14px;
    border: 0;
    border-radius: 10px;
    box-shadow: 0 0 0 1px var(--wp-line);
    text-align: left;
    cursor: pointer;
    transition: box-shadow 140ms ease;
  }

  .card:hover {
    box-shadow: 0 0 0 1px var(--wp-muted);
  }

  .card[aria-pressed='true'] {
    box-shadow: 0 0 0 2px var(--wp-accent);
  }

  .title {
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .swatches {
    display: flex;
    grid-row: 2;
    gap: 6px;
  }

  .swatches i {
    width: 34px;
    height: 22px;
    box-shadow: inset 0 0 0 1px rgb(128 128 128 / 0.3);
  }

  .actions {
    display: flex;
    gap: 14px;
    padding: 6px 2px 0;
  }
</style>
