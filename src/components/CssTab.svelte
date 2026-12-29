<script lang="ts">
  import { copyText } from '../lib/clipboard';
  import { parseThemeCss, serializeOverrides, serializeThemeDocument, type ThemeParseError } from '../lib/theme-css';
  import type { ThemeSession } from '../lib/theme-session';

  type Props = { session: ThemeSession; notify: (message: string) => void };

  let { session, notify }: Props = $props();
  const { theme, overrides } = $derived(session);

  let view = $state<'changes' | 'all'>('changes');
  /** What the user is typing. Undefined means the box follows the theme. */
  let draft = $state<string>();
  let errors = $state<ThemeParseError[]>([]);

  let css = $derived(view === 'changes' ? serializeOverrides($theme, $overrides) : serializeThemeDocument($theme));

  function show(next: typeof view): void {
    view = next;
    discard();
  }

  function discard(): void {
    draft = undefined;
    errors = [];
  }

  function apply(): void {
    const text = draft ?? '';
    const replace = view === 'changes';

    if (replace && !text.trim()) {
      session.reset();
      return discard();
    }

    const result = parseThemeCss(text);
    errors = result.errors;
    if (errors.length > 0) return;

    session.importDocument(result.document, replace);
    discard();
    notify('CSS applied to the page');
  }

  async function copy(): Promise<void> {
    notify(
      (await copyText(draft ?? css)) ? 'CSS copied' : 'Copying is blocked on this page. Select the text and copy it.',
    );
  }
</script>

<div class="segmented" role="group" aria-label="What to show">
  <button type="button" aria-pressed={view === 'changes'} onclick={() => show('changes')}>Your changes</button>
  <button type="button" aria-pressed={view === 'all'} onclick={() => show('all')}>Whole theme</button>
</div>

<textarea
  class="field"
  spellcheck="false"
  aria-label="Theme CSS"
  aria-invalid={errors.length > 0}
  placeholder={'Nothing changed yet.\n\nPaste a theme here to try it on this page, for example the :root and .dark blocks of a globals.css.'}
  value={draft ?? css}
  oninput={(event) => {
    draft = event.currentTarget.value;
    errors = [];
  }}></textarea>

{#each errors as error, index (index)}
  <p class="error" role="alert"><b>Line {error.line}.</b> {error.message} <code>{error.snippet}</code></p>
{/each}

<div class="actions">
  {#if draft !== undefined}
    <button class="btn primary" type="button" onclick={apply}>Apply to page</button>
    <button class="btn" type="button" onclick={discard}>Discard</button>
  {:else}
    <button class="btn primary" type="button" disabled={!css} onclick={copy}>Copy CSS</button>
  {/if}
</div>

<style>
  textarea {
    flex: 1;
    width: 100%;
    min-height: 220px;
    margin: 10px 0;
    padding: 12px;
    resize: none;
    font: 12px/1.6 var(--wp-mono);
    white-space: pre;
  }

  textarea:placeholder-shown {
    white-space: pre-wrap;
  }

  .actions {
    display: flex;
    gap: 8px;
  }

  .error {
    margin-bottom: 8px;
    color: var(--wp-danger);
  }

  code {
    display: block;
    overflow: hidden;
    color: var(--wp-muted);
    font: 12px/1.6 var(--wp-mono);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
