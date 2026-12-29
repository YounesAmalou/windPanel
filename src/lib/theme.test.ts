import { describe, expect, test } from 'bun:test';
import { groupThemeVariables, hasRequiredThemeVariables, isLikelyColorVariable, mergeVariables } from './theme';

describe('theme helpers', () => {
  test('keeps built-in variables first and never invents missing ones', () => {
    expect(mergeVariables(['custom-token', 'primary', '--z-token', 'background'])).toEqual([
      'background',
      'primary',
      'custom-token',
      'z-token',
    ]);
  });

  test('groups variables into sections', () => {
    const groups = groupThemeVariables([
      'background',
      'primary',
      'border',
      'sidebar-border',
      'chart-1',
      'radius',
      'shadow-md',
      'font-heading',
      'spring',
    ]);
    const lookup = Object.fromEntries(groups.map((group) => [group.id, group.variables]));

    expect(lookup).toEqual({
      colors: ['background', 'primary', 'border'],
      sidebar: ['sidebar-border'],
      charts: ['chart-1'],
      shape: ['radius', 'shadow-md'],
      typography: ['font-heading'],
      misc: ['spring'],
    });
  });

  test('accepts a stock shadcn theme, which defines no shadows', () => {
    const stock = { background: 'oklch(1 0 0)', foreground: 'oklch(0.145 0 0)', primary: 'oklch(0.205 0 0)' };

    expect(hasRequiredThemeVariables(stock)).toBe(true);
    expect(hasRequiredThemeVariables({ ...stock, background: '' })).toBe(false);
  });

  test('does not mistake fonts and shadows for colours', () => {
    expect(isLikelyColorVariable('font-sans', 'serif')).toBe(false);
    expect(isLikelyColorVariable('shadow-sm', '0 1px 2px rgb(0 0 0 / 0.1)')).toBe(false);
    expect(isLikelyColorVariable('brand', '222.2 84% 4.9%')).toBe(true);
    expect(isLikelyColorVariable('primary', 'var(--brand)')).toBe(true);
  });
});
