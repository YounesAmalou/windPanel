import { describe, expect, test } from 'bun:test';
import { contrastRatio, formatColorLike, formatOklch, oklchToRgb, parseOklch, toCssColor } from './color';

const oklch = (value: string) => parseOklch(value) ?? expect.unreachable(value);

describe('colours', () => {
  test('reads the shapes browsers and minifiers print', () => {
    expect(parseOklch('oklch(16% .025 263)')).toEqual({ l: 0.16, c: 0.025, h: 263, alpha: 1 });
    expect(parseOklch('oklch(1 0 0 / 10%)')).toEqual({ l: 1, c: 0, h: 0, alpha: 0.1 });
    expect(parseOklch('oklch(0.5 0 none)')).toEqual({ l: 0.5, c: 0, h: 0, alpha: 1 });
    expect(parseOklch('#fff')).toBeUndefined();
  });

  test('round-trips through its own format', () => {
    expect(formatOklch(oklch('oklch(0.77 0.1 212.35)'))).toBe('oklch(0.77 0.1 212.35)');
    expect(formatOklch(oklch('oklch(0.77 0.1 212.35 / 50%)'))).toBe('oklch(0.77 0.1 212.35 / 0.5)');
  });

  test('converts to sRGB', () => {
    const [r, g, b] = oklchToRgb(oklch('oklch(0.62796 0.25768 29.234)'));
    expect(r).toBeCloseTo(1, 2);
    expect(g).toBeCloseTo(0, 2);
    expect(b).toBeCloseTo(0, 2);
  });

  test('keeps bare hsl channels when the page uses them', () => {
    expect(formatColorLike(oklch('oklch(1 0 0)'), '0 0% 100%')).toMatch(/^[\d.]+ [\d.]+% 100%$/);
    expect(formatColorLike(oklch('oklch(0.62796 0.25768 29.234)'), '222 84% 5%')).toBe('0 100% 50%');
    expect(toCssColor('222.2 84% 4.9%')).toBe('hsl(222.2 84% 4.9%)');
  });

  test('measures contrast', () => {
    expect(contrastRatio(oklch('oklch(1 0 0)'), oklch('oklch(0 0 0)'))).toBeCloseTo(21, 1);
  });
});
