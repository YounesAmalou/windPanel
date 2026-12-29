export type Oklch = { l: number; c: number; h: number; alpha: number };

const HSL_CHANNELS = /^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%(?:\s*\/\s*([\d.]+%?))?$/;
const OKLCH =
  /^oklch\(\s*([\d.]+%?|none)\s+([\d.]+%?|none)\s+(-?[\d.]+|none)(?:deg)?(?:\s*\/\s*([\d.]+%?|none))?\s*\)$/i;

/** Tailwind v3 shadcn themes store bare channels ("0 0% 100%") and wrap them in hsl() later. */
export function isHslChannels(value: string): boolean {
  return HSL_CHANNELS.test(value.trim());
}

export function toCssColor(value: string): string {
  const trimmed = value.trim();
  return isHslChannels(trimmed) ? `hsl(${trimmed})` : trimmed;
}

export function parseOklch(value: string): Oklch | undefined {
  const match = value.trim().match(OKLCH);
  if (!match) return undefined;

  return {
    l: channel(match[1], 1),
    c: channel(match[2], 0.4),
    h: channel(match[3], 360),
    alpha: match[4] === undefined ? 1 : channel(match[4], 1),
  };
}

/** Reads any CSS colour, var() references included, by letting the browser convert it. */
export function readColor(value: string, probe: HTMLElement): Oklch | undefined {
  const css = toCssColor(value);
  const direct = parseOklch(css);
  if (direct || !css) return direct;

  probe.style.color = '';
  probe.style.color = `oklch(from ${css} l c h / alpha)`;
  return probe.style.color ? parseOklch(getComputedStyle(probe).color) : undefined;
}

export function formatOklch({ l, c, h, alpha }: Oklch): string {
  const suffix = alpha < 1 ? ` / ${round(alpha, 3)}` : '';
  return `oklch(${round(l, 4)} ${round(c, 4)} ${round(h, 2)}${suffix})`;
}

/** Writes a colour in the notation the page already uses, so hsl(var(--primary)) keeps working. */
export function formatColorLike(color: Oklch, current: string): string {
  return isHslChannels(current) ? formatHslChannels(color) : formatOklch(color);
}

export function oklchToRgb({ l, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    gamma(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    gamma(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    gamma(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ];
}

/** WCAG contrast ratio of two opaque colours. */
export function contrastRatio(first: Oklch, second: Oklch): number {
  const [a, b] = [luminance(first), luminance(second)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function formatHslChannels(color: Oklch): string {
  const [r, g, b] = oklchToRgb(color);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  let h = 0;

  if (delta > 0) {
    if (max === r) h = ((g - b) / delta + 6) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }

  const alpha = color.alpha < 1 ? ` / ${round(color.alpha, 3)}` : '';
  return `${round(h * 60, 1)} ${round(s * 100, 1)}% ${round(l * 100, 1)}%${alpha}`;
}

function luminance(color: Oklch): number {
  const [r, g, b] = oklchToRgb(color).map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function gamma(value: number): number {
  const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.min(1, Math.max(0, encoded));
}

function channel(value: string | undefined, whole: number): number {
  if (!value || value === 'none') return 0;
  return value.endsWith('%') ? (Number.parseFloat(value) / 100) * whole : Number.parseFloat(value);
}

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}
