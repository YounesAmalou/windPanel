import { splitTopLevel } from './theme-css';

export type Shadow = { x: string; y: string; blur: string; spread: string; color: string; inset: boolean };

const LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em)?$/i;

/** Reads the first layer of a box-shadow. The others are kept as they are by formatShadow. */
export function parseShadow(value: string): Shadow {
  // Break on spaces that are not inside a colour function.
  const parts = (splitTopLevel(value, ',')[0] ?? '').match(/(?:[^\s(]+(?:\([^()]*(?:\([^()]*\)[^()]*)*\))?)+/g) ?? [];
  const lengths = parts.filter((part) => LENGTH.test(part));
  const color = parts.find((part) => !LENGTH.test(part) && !/^(?:inset|none)$/i.test(part));

  return {
    x: lengths[0] ?? '0px',
    y: lengths[1] ?? '0px',
    blur: lengths[2] ?? '0px',
    spread: lengths[3] ?? '0px',
    color: color ?? 'oklch(0 0 0 / 0.1)',
    inset: parts.some((part) => part.toLowerCase() === 'inset'),
  };
}

export function formatShadow(shadow: Shadow, previous: string): string {
  const { x, y, blur, spread, color, inset } = shadow;
  const first = `${inset ? 'inset ' : ''}${x} ${y} ${blur} ${spread} ${color}`;
  return [first, ...splitTopLevel(previous, ',').slice(1)].join(', ');
}
