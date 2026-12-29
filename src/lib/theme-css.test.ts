import { describe, expect, test } from 'bun:test';
import { parseThemeCss, readRootSelector, serializeOverrides, serializeThemeDocument } from './theme-css';

describe('theme css', () => {
  test('parses root, class, and data-attribute modes', () => {
    const { document, errors } = parseThemeCss(`
      :root { --background: oklch(1 0 0); --primary: oklch(0.52 0.24 292); }
      .dark { --background: oklch(0.15 0.01 270); }
      body[data-theme="sepia"] { --background: oklch(0.94 0.04 83); }
    `);

    expect(errors).toEqual([]);
    expect(document.modes.map((mode) => mode.id)).toEqual(['base', 'dark', 'sepia']);
    expect(document.modes[2]?.activation).toEqual({
      type: 'attribute',
      target: 'body',
      name: 'data-theme',
      value: 'sepia',
    });
  });

  test('accepts a whole globals.css', () => {
    const { document, errors } = parseThemeCss(`
      @import "tailwindcss";
      @custom-variant dark (&:is(.dark *));
      /* tokens { } */
      :root { --radius: 0.5rem; --background: white; }
      @theme inline { --color-background: var(--background); }
      @layer base {
        .dark { --background: black; }
        * { @apply border-border; }
      }
      .dark { --primary: red; }
      @media (prefers-color-scheme: dark) { :root { --background: #111; } }
    `);

    expect(errors).toEqual([]);
    expect(document.modes.map((mode) => [mode.id, mode.values])).toEqual([
      ['base', { radius: '0.5rem', background: 'white' }],
      ['dark', { background: 'black', primary: 'red' }],
      ['system-dark', { background: '#111' }],
    ]);
  });

  test('reports mistakes with their line and column', () => {
    const missingColon = parseThemeCss(':root {\n  --background oklch(1 0 0);\n}').errors;
    expect(missingColon).toHaveLength(1);
    expect(missingColon[0]).toMatchObject({ line: 2, column: 3, snippet: '--background oklch(1 0 0)' });

    expect(parseThemeCss(':root {\n  --background: white\n  --primary: red;\n}').errors[0]?.message).toContain(
      'semicolon',
    );
    expect(parseThemeCss(':root { --background: white;').errors[0]?.message).toContain('closing brace');
    expect(parseThemeCss('.card { color: red }').errors[0]?.message).toContain('No theme variables');
  });

  test('survives a round trip, system mode included', () => {
    const css = `:root {
  --background: white;
}

.dark {
  --background: black;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #111;
  }
}`;
    expect(serializeThemeDocument(parseThemeCss(css).document)).toBe(css);
  });

  test('exports only what changed', () => {
    const { document } = parseThemeCss(':root { --background: white; --primary: red; } .dark { --background: black; }');
    expect(serializeOverrides(document, { base: { primary: 'blue' }, dark: {} })).toBe(
      ':root {\n  --primary: blue;\n}',
    );
  });

  test('ignores selectors that style something inside the page', () => {
    expect(readRootSelector('.dark .card')).toBeUndefined();
    expect(readRootSelector('.dark *')).toBeUndefined();
    expect(readRootSelector(':host')).toBeUndefined();
    expect(readRootSelector(':is(.dark)')?.id).toBe('dark');
    expect(readRootSelector('html.dark body')?.activation).toEqual({ type: 'class', target: 'html', value: 'dark' });
    expect(readRootSelector('[data-theme=dark]')?.activation).toMatchObject({ target: 'any', value: 'dark' });
  });
});
