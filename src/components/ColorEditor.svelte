<script lang="ts">
  import { contrastRatio, formatColorLike, oklchToRgb, readColor, toCssColor, type Oklch } from '../lib/color';

  type Props = {
    value: string;
    /** The page's own value, which decides the notation to write. */
    like: string;
    /** The colour this one is read against, such as primary for primary-foreground. */
    partner?: { name: string; value: string };
    onchange: (value: string) => void;
  };

  type EyeDropperWindow = { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };

  let { value, like, partner, onchange }: Props = $props();

  const MAX_CHROMA = 0.34;
  const PLANE = { width: 80, height: 40 };
  const { EyeDropper } = window as EyeDropperWindow;

  let probe: HTMLElement;
  let canvas: HTMLCanvasElement;
  let color = $state<Oklch>({ l: 0.7, c: 0.1, h: 210, alpha: 1 });
  let contrast = $state<number>();
  let written = '';

  // Greys have no hue, so keep the picker's own position unless the value came from elsewhere.
  $effect(() => {
    if (value === written) return;
    const next = readColor(value, probe);
    if (next) color = next;
  });

  $effect(() => {
    const other = partner && readColor(partner.value, probe);
    contrast = other && other.alpha === 1 && color.alpha === 1 ? contrastRatio(color, other) : undefined;
  });

  $effect(() => {
    const context = canvas.getContext('2d');
    if (!context) return;

    const image = context.createImageData(PLANE.width, PLANE.height);
    for (let y = 0; y < PLANE.height; y += 1) {
      for (let x = 0; x < PLANE.width; x += 1) {
        const l = 1 - y / (PLANE.height - 1);
        const c = (x / (PLANE.width - 1)) * MAX_CHROMA;
        const rgb = oklchToRgb({ l, c, h: color.h, alpha: 1 });
        image.data.set([...rgb.map((part) => part * 255), 255], (y * PLANE.width + x) * 4);
      }
    }
    context.putImageData(image, 0, 0);
  });

  function update(patch: Partial<Oklch>): void {
    color = { ...color, ...patch };
    written = formatColorLike(color, like || value);
    onchange(written);
  }

  function pick(event: PointerEvent & { currentTarget: HTMLElement }): void {
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    update({ l: 1 - y, c: x * MAX_CHROMA });
  }

  async function pickFromPage(): Promise<void> {
    if (!EyeDropper) return;
    try {
      const { sRGBHex } = await new EyeDropper().open();
      const picked = readColor(sRGBHex, probe);
      if (picked) update({ ...picked, alpha: 1 });
    } catch {
      // Escape cancels the eyedropper.
    }
  }

  function setChannel(channel: keyof Oklch, max: number, raw: string): void {
    const number = Number.parseFloat(raw);
    if (Number.isFinite(number)) update({ [channel]: Math.min(max, Math.max(0, number)) });
  }
</script>

<div class="color">
  <span bind:this={probe} hidden></span>

  <!-- The number fields below do the same job from the keyboard. -->
  <div class="plane" aria-hidden="true" onpointerdown={pick} onpointermove={pick}>
    <canvas bind:this={canvas} width={PLANE.width} height={PLANE.height}></canvas>
    <span
      class="cursor"
      style:left="{Math.min(1, color.c / MAX_CHROMA) * 100}%"
      style:top="{(1 - color.l) * 100}%"
      style:background="oklch({color.l}
      {color.c}
      {color.h})"
    ></span>
  </div>

  <div class="sliders">
    <input
      class="hue"
      type="range"
      min="0"
      max="360"
      step="1"
      aria-label="Hue"
      value={color.h}
      oninput={(event) => update({ h: event.currentTarget.valueAsNumber })}
    />
    <input
      class="alpha"
      type="range"
      min="0"
      max="1"
      step="0.01"
      aria-label="Opacity"
      style:--color="oklch({color.l}
      {color.c}
      {color.h})"
      value={color.alpha}
      oninput={(event) => update({ alpha: event.currentTarget.valueAsNumber })}
    />
  </div>

  <div class="channels">
    {#each [['l', 'Lightness', 1, 0.01, 3], ['c', 'Chroma', 0.4, 0.005, 3], ['h', 'Hue', 360, 1, 1], ['alpha', 'Opacity', 1, 0.01, 2]] as const as [channel, label, max, step, digits] (channel)}
      <label>
        {label}
        <input
          class="field"
          type="number"
          min="0"
          {max}
          {step}
          value={Number(color[channel].toFixed(digits))}
          onchange={(event) => setChannel(channel, max, event.currentTarget.value)}
        />
      </label>
    {/each}
  </div>

  {#if partner || EyeDropper}
    <div class="extras">
      {#if partner && contrast}
        <span class="sample" style:background={toCssColor(partner.value)} style:color={toCssColor(value)}>Aa</span>
        <span class="contrast">
          <b>{contrast.toFixed(1)}:1</b> against {partner.name}, {contrast >= 4.5
            ? 'readable'
            : contrast >= 3
              ? 'large text only'
              : 'too low for text'}
        </span>
      {/if}
      {#if EyeDropper}
        <button class="btn" type="button" onclick={pickFromPage}>Pick from page</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .color {
    display: grid;
    gap: 12px;
  }

  .plane {
    position: relative;
    height: 132px;
    cursor: crosshair;
    touch-action: none;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 6px;
  }

  .cursor {
    position: absolute;
    width: 16px;
    height: 16px;
    border: 2px solid #fff;
    border-radius: 50%;
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.45);
    translate: -50% -50%;
    pointer-events: none;
  }

  .sliders {
    display: grid;
    gap: 10px;
  }

  .sliders input {
    width: 100%;
    height: 14px;
    margin: 0;
    appearance: none;
    border-radius: 7px;
    cursor: pointer;
  }

  .hue {
    background: linear-gradient(to right in oklch longer hue, oklch(0.72 0.17 0), oklch(0.72 0.17 359.9));
  }

  .alpha {
    background:
      linear-gradient(to right, transparent, var(--color)),
      repeating-conic-gradient(#b8c2c7 0 25%, #fff 0 50%) 0 0 / 8px 8px;
  }

  .sliders input::-webkit-slider-thumb {
    width: 18px;
    height: 18px;
    appearance: none;
    border: 2px solid #fff;
    border-radius: 50%;
    background: transparent;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.45),
      inset 0 0 0 1px rgb(0 0 0 / 0.25);
  }

  .sliders input::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: 2px solid #fff;
    border-radius: 50%;
    background: transparent;
    box-shadow:
      0 0 0 1px rgb(0 0 0 / 0.45),
      inset 0 0 0 1px rgb(0 0 0 / 0.25);
  }

  .channels {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }

  .extras {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .extras .btn {
    margin-left: auto;
  }

  .sample {
    display: grid;
    flex: none;
    width: 32px;
    height: 32px;
    place-items: center;
    border-radius: 6px;
    font-weight: 600;
  }

  .contrast {
    color: var(--wp-muted);
    line-height: 1.35;
  }

  b {
    color: var(--wp-text);
    font-weight: 600;
  }
</style>
