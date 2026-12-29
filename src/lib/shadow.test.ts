import { expect, test } from 'bun:test';
import { formatShadow, parseShadow } from './shadow';

test('edits the first layer and keeps the rest', () => {
  const value = '0 1px 3px 0px oklch(0 0 0 / 0.10), 0 1px 2px -1px rgb(0, 0, 0)';
  const shadow = parseShadow(value);

  expect(shadow).toEqual({ x: '0', y: '1px', blur: '3px', spread: '0px', color: 'oklch(0 0 0 / 0.10)', inset: false });
  expect(formatShadow({ ...shadow, y: '4px' }, value)).toBe(
    '0 4px 3px 0px oklch(0 0 0 / 0.10), 0 1px 2px -1px rgb(0, 0, 0)',
  );
});

test('reads inset, nested colour functions and none', () => {
  expect(parseShadow('inset 0 .5rem 1em color-mix(in oklch, var(--ring) 50%, black)')).toMatchObject({
    y: '.5rem',
    blur: '1em',
    color: 'color-mix(in oklch, var(--ring) 50%, black)',
    inset: true,
  });
  expect(parseShadow('none')).toMatchObject({ x: '0px', color: 'oklch(0 0 0 / 0.1)' });
});
