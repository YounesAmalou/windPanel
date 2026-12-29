import { describe, expect, test } from 'bun:test';
import { BUNDLED_PRESETS, normalizePreset, presetValuesFor } from './presets';
import type { ThemeModeDefinition } from './theme';

const mode = (id: string, background: string): ThemeModeDefinition => ({
  id,
  label: id,
  selector: `.${id}`,
  source: 'css-rule',
  values: { background, primary: background },
});

describe('presets', () => {
  test('normalizes object-shaped mode maps from clipboard imports', () => {
    const preset = normalizePreset({
      name: 'Clipboard preset',
      modes: {
        light: { background: 'oklch(1 0 0)', 'font-sans': 'Georgia, serif' },
        dark: { background: 'oklch(0 0 0)' },
      },
    });

    expect(preset?.modes.map((item) => [item.id, item.label])).toEqual([
      ['base', 'Light'],
      ['dark', 'dark'],
    ]);
    expect(preset?.modes[0]?.values['font-sans']).toBe('Georgia, serif');
  });

  test('uses the dark values for a dark mode the preset does not name', () => {
    const [preset] = BUNDLED_PRESETS;
    if (!preset) return expect.unreachable();

    expect(presetValuesFor(preset, mode('dim', 'oklch(0.2 0.02 245)')).background).toBe('oklch(0.15 0.01 270)');
    expect(presetValuesFor(preset, mode('sepia', 'oklch(0.94 0.04 83)')).background).toBe('oklch(1 0 0)');
  });

  test('writes hsl channels for a page that wraps its variables in hsl()', () => {
    const [preset] = BUNDLED_PRESETS;
    if (!preset) return expect.unreachable();

    expect(presetValuesFor(preset, mode('dark', '222 84% 5%')).primary).toMatch(/^[\d.]+ [\d.]+% [\d.]+%$/);
  });
});
