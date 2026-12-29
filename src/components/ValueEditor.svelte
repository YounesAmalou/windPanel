<script lang="ts" module>
  export type EditorKind = 'color' | 'font' | 'shadow' | 'length' | 'text';

  /** Which editor suits a variable. Plain text has none beyond the field in its row. */
  export function editorKind(variable: string, value: string): EditorKind {
    const name = variable.toLowerCase();
    if (isLikelyColorVariable(variable, value)) return 'color';
    if (name.includes('shadow')) return 'shadow';
    if (/font(?!-(?:size|weight))/.test(name)) return 'font';
    if (/^-?[\d.]+(?:px|rem|em)$/.test(value.trim())) return 'length';
    return 'text';
  }
</script>

<script lang="ts">
  import { formatShadow, parseShadow, type Shadow } from '../lib/shadow';
  import { isLikelyColorVariable } from '../lib/theme';
  import ColorEditor from './ColorEditor.svelte';

  type Props = {
    kind: EditorKind;
    value: string;
    like: string;
    partner?: { name: string; value: string };
    onchange: (value: string) => void;
  };

  let { kind, value, like, partner, onchange }: Props = $props();

  const FONT_STACKS = [
    'ui-sans-serif, system-ui, sans-serif',
    'Inter, ui-sans-serif, system-ui, sans-serif',
    '"Helvetica Neue", Arial, sans-serif',
    'Verdana, Geneva, sans-serif',
    'Georgia, Cambria, serif',
    'ui-monospace, Menlo, Consolas, monospace',
  ];
  // The page's own web fonts come first: they are certain to render.
  const fonts = [
    ...new Set([
      ...Array.from(document.fonts, (font) => `"${font.family.replace(/^["']|["']$/g, '')}", sans-serif`),
      ...FONT_STACKS,
    ]),
  ];

  const shadowSliders = [
    ['x', 'Across', -40, 40],
    ['y', 'Down', -40, 40],
    ['blur', 'Blur', 0, 80],
    ['spread', 'Spread', -40, 40],
  ] as const;

  let shadow = $derived(parseShadow(value));
  let length = $derived(splitLength(value));

  function splitLength(text: string): { amount: number; unit: string } {
    const match = text.trim().match(/^(-?[\d.]+)([a-z]*)$/i);
    return { amount: Number.parseFloat(match?.[1] ?? '0') || 0, unit: match?.[2] || 'px' };
  }

  function updateShadow(patch: Partial<Shadow>): void {
    onchange(formatShadow({ ...shadow, ...patch }, value));
  }
</script>

{#if kind === 'color'}
  <ColorEditor {value} {like} {partner} {onchange} />
{:else if kind === 'font'}
  <div class="fonts">
    {#each fonts as font (font)}
      <button type="button" aria-pressed={font === value} style:font-family={font} onclick={() => onchange(font)}>
        {font.split(',')[0]?.replaceAll('"', '')}
      </button>
    {/each}
  </div>
{:else if kind === 'shadow'}
  <div class="stack">
    <div class="shadow-stage"><span style:box-shadow={value}></span></div>
    {#each shadowSliders as [part, label, min, max] (part)}
      {const { amount, unit } = $derived(splitLength(shadow[part]))}
      {const scale = $derived(unit === 'px' ? 1 : 1 / 16)}
      <label class="slider">
        {label}
        <input
          type="range"
          min={min * scale}
          max={max * scale}
          step={scale}
          value={amount}
          oninput={(event) => updateShadow({ [part]: `${event.currentTarget.value}${unit}` })}
        />
        <output>{amount}{unit}</output>
      </label>
    {/each}
    <label class="slider">
      Color
      <input
        class="field"
        spellcheck="false"
        value={shadow.color}
        onchange={(event) => updateShadow({ color: event.currentTarget.value.trim() || 'transparent' })}
      />
    </label>
    <label class="check">
      <input
        type="checkbox"
        checked={shadow.inset}
        onchange={(event) => updateShadow({ inset: event.currentTarget.checked })}
      />
      Inside the box
    </label>
  </div>
{:else if kind === 'length'}
  <label class="slider">
    Size
    <input
      type="range"
      min="0"
      max={length.unit === 'px' ? 32 : 2}
      step={length.unit === 'px' ? 1 : 0.025}
      value={length.amount}
      oninput={(event) => onchange(`${event.currentTarget.value}${length.unit}`)}
    />
    <output>{length.amount}{length.unit}</output>
  </label>
{/if}

<style>
  .fonts {
    display: grid;
    gap: 2px;
  }

  .fonts button {
    padding: 8px 10px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font-size: 15px;
    text-align: left;
    cursor: pointer;
  }

  .fonts button:hover,
  .fonts button[aria-pressed='true'] {
    background: var(--wp-surface);
  }

  .fonts button[aria-pressed='true'] {
    color: var(--wp-accent);
  }

  .stack {
    display: grid;
    gap: 10px;
  }

  .shadow-stage {
    display: grid;
    height: 96px;
    place-items: center;
    border-radius: 6px;
    background: #eef1f3;
  }

  .shadow-stage span {
    width: 96px;
    height: 44px;
    border-radius: 6px;
    background: #fff;
  }

  .slider {
    display: grid;
    grid-template-columns: 52px 1fr auto;
    align-items: center;
    gap: 10px;
  }

  .slider input[type='range'] {
    width: 100%;
    margin: 0;
    accent-color: var(--wp-accent);
  }

  .slider .field {
    grid-column: span 2;
  }

  output {
    min-width: 52px;
    color: var(--wp-text);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--wp-text);
  }

  .check input {
    margin: 0;
    accent-color: var(--wp-accent);
  }
</style>
