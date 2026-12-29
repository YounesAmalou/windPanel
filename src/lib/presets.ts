import { formatColorLike, formatOklch, isHslChannels, parseOklch } from './color';
import {
  DEFAULT_MODE_ID,
  collectVariablesFromModes,
  mergeVariables,
  normalizeVariableName,
  type ThemeDocument,
  type ThemeModeDefinition,
  type ThemeValues,
} from './theme';
import { stored } from './storage';

export type PresetSource = 'bundled' | 'user';

export type ThemePresetMode = {
  id: string;
  label: string;
  selector: string;
  values: ThemeValues;
};

export type ThemePreset = {
  schemaVersion: 1;
  id: string;
  name: string;
  description?: string;
  source: PresetSource;
  createdAt: number;
  updatedAt: number;
  variables: string[];
  modes: ThemePresetMode[];
};

export const userPresetsStorage = stored<ThemePreset[]>('user-presets', []);

export const BUNDLED_PRESETS: ThemePreset[] = [
  createBundledPreset('violet-focus', 'Violet Focus', {
    light: {
      'font-heading': 'Inter, ui-sans-serif, system-ui, sans-serif',
      'font-sans': 'Inter, ui-sans-serif, system-ui, sans-serif',
      background: 'oklch(1 0 0)',
      foreground: 'oklch(0.15 0.01 270)',
      card: 'oklch(0.99 0.004 270)',
      'card-foreground': 'oklch(0.15 0.01 270)',
      primary: 'oklch(0.54 0.26 292)',
      'primary-foreground': 'oklch(0.98 0.02 292)',
      secondary: 'oklch(0.94 0.03 280)',
      'secondary-foreground': 'oklch(0.22 0.02 280)',
      muted: 'oklch(0.96 0.01 270)',
      'muted-foreground': 'oklch(0.48 0.03 270)',
      accent: 'oklch(0.92 0.06 310)',
      'accent-foreground': 'oklch(0.24 0.05 310)',
      destructive: 'oklch(0.58 0.24 27)',
      border: 'oklch(0.9 0.01 270)',
      input: 'oklch(0.9 0.01 270)',
      ring: 'oklch(0.62 0.18 292)',
      radius: '0.75rem',
      'shadow-sm': '0 1px 3px 0 oklch(0 0 0 / 0.10)',
      shadow: '0 1px 3px 0 oklch(0 0 0 / 0.10), 0 1px 2px -1px oklch(0 0 0 / 0.10)',
    },
    dark: {
      'font-heading': 'Inter, ui-sans-serif, system-ui, sans-serif',
      'font-sans': 'Inter, ui-sans-serif, system-ui, sans-serif',
      background: 'oklch(0.15 0.01 270)',
      foreground: 'oklch(0.98 0.004 270)',
      card: 'oklch(0.2 0.02 270)',
      'card-foreground': 'oklch(0.98 0.004 270)',
      primary: 'oklch(0.68 0.2 292)',
      'primary-foreground': 'oklch(0.16 0.02 292)',
      secondary: 'oklch(0.28 0.03 280)',
      'secondary-foreground': 'oklch(0.96 0.01 280)',
      muted: 'oklch(0.25 0.02 270)',
      'muted-foreground': 'oklch(0.72 0.03 270)',
      accent: 'oklch(0.32 0.08 310)',
      'accent-foreground': 'oklch(0.96 0.02 310)',
      destructive: 'oklch(0.7 0.19 22)',
      border: 'oklch(1 0 0 / 12%)',
      input: 'oklch(1 0 0 / 16%)',
      ring: 'oklch(0.68 0.16 292)',
      radius: '0.75rem',
      'shadow-sm': '0 1px 3px 0 oklch(0 0 0 / 0.20)',
      shadow: '0 1px 3px 0 oklch(0 0 0 / 0.22), 0 1px 2px -1px oklch(0 0 0 / 0.20)',
    },
  }),
  createBundledPreset('forest-calm', 'Forest Calm', {
    light: {
      'font-heading': 'Georgia, Cambria, "Times New Roman", serif',
      'font-sans': 'Georgia, Cambria, "Times New Roman", serif',
      background: 'oklch(0.99 0.01 145)',
      foreground: 'oklch(0.17 0.03 150)',
      card: 'oklch(1 0 0)',
      'card-foreground': 'oklch(0.17 0.03 150)',
      primary: 'oklch(0.51 0.15 155)',
      'primary-foreground': 'oklch(0.98 0.02 145)',
      secondary: 'oklch(0.92 0.05 145)',
      'secondary-foreground': 'oklch(0.22 0.04 150)',
      muted: 'oklch(0.94 0.03 145)',
      'muted-foreground': 'oklch(0.45 0.05 150)',
      accent: 'oklch(0.86 0.12 85)',
      'accent-foreground': 'oklch(0.24 0.04 85)',
      border: 'oklch(0.88 0.04 145)',
      input: 'oklch(0.88 0.04 145)',
      ring: 'oklch(0.55 0.13 155)',
      radius: '0.5rem',
      'shadow-sm': '0 1px 3px 0 oklch(0.22 0.06 145 / 0.10)',
      shadow: '0 1px 3px 0 oklch(0.22 0.06 145 / 0.10), 0 1px 2px -1px oklch(0.22 0.06 145 / 0.10)',
    },
    dark: {
      'font-heading': 'Georgia, Cambria, "Times New Roman", serif',
      'font-sans': 'Georgia, Cambria, "Times New Roman", serif',
      background: 'oklch(0.15 0.03 155)',
      foreground: 'oklch(0.96 0.02 145)',
      card: 'oklch(0.21 0.04 155)',
      'card-foreground': 'oklch(0.96 0.02 145)',
      primary: 'oklch(0.72 0.14 155)',
      'primary-foreground': 'oklch(0.15 0.03 155)',
      secondary: 'oklch(0.28 0.04 155)',
      'secondary-foreground': 'oklch(0.96 0.02 145)',
      muted: 'oklch(0.25 0.03 155)',
      'muted-foreground': 'oklch(0.72 0.04 145)',
      accent: 'oklch(0.76 0.13 85)',
      'accent-foreground': 'oklch(0.18 0.03 85)',
      border: 'oklch(1 0 0 / 12%)',
      input: 'oklch(1 0 0 / 16%)',
      ring: 'oklch(0.69 0.12 155)',
      radius: '0.5rem',
      'shadow-sm': '0 1px 3px 0 oklch(0 0 0 / 0.20)',
      shadow: '0 1px 3px 0 oklch(0 0 0 / 0.25), 0 1px 2px -1px oklch(0 0 0 / 0.22)',
    },
  }),
  createBundledPreset('mono-brutal', 'Mono Brutal', {
    light: {
      'font-heading': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      'font-sans': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      background: 'oklch(1 0 0)',
      foreground: 'oklch(0 0 0)',
      card: 'oklch(0.96 0 0)',
      'card-foreground': 'oklch(0 0 0)',
      primary: 'oklch(0 0 0)',
      'primary-foreground': 'oklch(1 0 0)',
      secondary: 'oklch(0.88 0 0)',
      'secondary-foreground': 'oklch(0 0 0)',
      muted: 'oklch(0.94 0 0)',
      'muted-foreground': 'oklch(0.42 0 0)',
      accent: 'oklch(0.84 0.18 90)',
      'accent-foreground': 'oklch(0 0 0)',
      destructive: 'oklch(0.55 0.24 27)',
      border: 'oklch(0 0 0)',
      input: 'oklch(0 0 0)',
      ring: 'oklch(0 0 0)',
      radius: '0rem',
      'shadow-sm': '4px 4px 0 0 oklch(0 0 0)',
      shadow: '6px 6px 0 0 oklch(0 0 0)',
    },
    dark: {
      'font-heading': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      'font-sans': 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      background: 'oklch(0 0 0)',
      foreground: 'oklch(1 0 0)',
      card: 'oklch(0.18 0 0)',
      'card-foreground': 'oklch(1 0 0)',
      primary: 'oklch(1 0 0)',
      'primary-foreground': 'oklch(0 0 0)',
      secondary: 'oklch(0.24 0 0)',
      'secondary-foreground': 'oklch(1 0 0)',
      muted: 'oklch(0.2 0 0)',
      'muted-foreground': 'oklch(0.72 0 0)',
      accent: 'oklch(0.84 0.18 90)',
      'accent-foreground': 'oklch(0 0 0)',
      destructive: 'oklch(0.7 0.19 22)',
      border: 'oklch(1 0 0)',
      input: 'oklch(1 0 0)',
      ring: 'oklch(1 0 0)',
      radius: '0rem',
      'shadow-sm': '4px 4px 0 0 oklch(1 0 0)',
      shadow: '6px 6px 0 0 oklch(1 0 0)',
    },
  }),
];

export function createPresetFromDocument(
  document: ThemeDocument,
  name: string,
  source: PresetSource = 'user',
): ThemePreset {
  const now = Date.now();
  const variables = document.variables.length > 0 ? document.variables : collectVariablesFromModes(document.modes);

  return {
    schemaVersion: 1,
    id: `${slugify(name)}-${now.toString(36)}`,
    name,
    source,
    createdAt: now,
    updatedAt: now,
    variables,
    modes: document.modes.map((mode) => ({
      id: mode.id,
      label: mode.label,
      selector: mode.selector,
      values: pickValues(mode.values, variables),
    })),
  };
}

/** The preset's values for one of the page's modes, written in the page's own colour notation. */
export function presetValuesFor(preset: ThemePreset, mode: ThemeModeDefinition): ThemeValues {
  const byId = preset.modes.find((item) => item.id === mode.id || item.selector === mode.selector);
  // "dim" or "midnight" have no counterpart in most presets: match them by how dark they are.
  const byLightness = preset.modes.find((item) => isDark(item.values) === isDark(mode.values));
  const values = (byId ?? byLightness ?? preset.modes[0])?.values ?? {};

  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value.trim())
      .map(([variable, value]) => {
        const color = isHslChannels(mode.values[variable] ?? '') ? parseOklch(value) : undefined;
        return [variable, color ? formatColorLike(color, mode.values[variable] ?? '') : value];
      }),
  );
}

function isDark(values: ThemeValues): boolean {
  const background = values.background ?? '';
  const channels = background.match(/([\d.]+)%(?:\s*\/.*)?$/);
  if (isHslChannels(background)) return Number(channels?.[1] ?? 100) < 50;
  return (parseOklch(background)?.l ?? 1) < 0.5;
}

export function normalizePreset(input: unknown): ThemePreset | undefined {
  if (!input || typeof input !== 'object') return undefined;

  const value = input as Partial<ThemePreset>;
  if (!value.name || typeof value.name !== 'string') return undefined;

  const now = Date.now();
  const rawModes = Array.isArray(value.modes)
    ? value.modes
    : value.modes && typeof value.modes === 'object'
      ? Object.entries(value.modes).map(([id, values]) => ({
          id: id === 'light' ? DEFAULT_MODE_ID : id,
          label: id === 'light' ? 'Light' : id,
          selector: id === 'light' ? ':root' : `.${id}`,
          values: values as ThemeValues,
        }))
      : [];

  const modes = rawModes
    .filter((mode): mode is ThemePresetMode =>
      Boolean(mode && typeof mode.id === 'string' && typeof mode.values === 'object'),
    )
    .map((mode) => ({
      id: mode.id,
      label: mode.id === DEFAULT_MODE_ID ? 'Light' : mode.label || mode.id,
      selector: mode.selector || (mode.id === DEFAULT_MODE_ID ? ':root' : `.${mode.id}`),
      values: normalizeValues(mode.values),
    }));

  if (modes.length === 0) return undefined;

  return {
    schemaVersion: 1,
    id: value.id || `${slugify(value.name)}-${now.toString(36)}`,
    name: value.name,
    description: value.description,
    source: 'user',
    createdAt: value.createdAt || now,
    updatedAt: now,
    variables: mergeVariables(value.variables || [], ...modes.map((mode) => Object.keys(mode.values))),
    modes,
  };
}

function createBundledPreset(id: string, name: string, values: { light: ThemeValues; dark: ThemeValues }): ThemePreset {
  const now = 1779316800000;
  const lightValues = withDerivedValues(values.light);
  const darkValues = withDerivedValues(values.dark);
  const modes = [
    {
      id: DEFAULT_MODE_ID,
      label: 'Light',
      selector: ':root',
      values: lightValues,
    },
    {
      id: 'dark',
      label: 'Dark',
      selector: '.dark',
      values: darkValues,
    },
  ];

  return {
    schemaVersion: 1,
    id,
    name,
    source: 'bundled',
    createdAt: now,
    updatedAt: now,
    variables: mergeVariables(Object.keys(lightValues), Object.keys(darkValues)),
    modes,
  };
}

/** Fills the tokens a bundled preset leaves out, so popovers, charts and the sidebar match it. */
function withDerivedValues(values: ThemeValues): ThemeValues {
  const primary = parseOklch(values.primary ?? '');
  const chart = (shift: number, lightness: number) =>
    primary
      ? formatOklch({ l: lightness, c: Math.min(primary.c, 0.17), h: (primary.h + shift) % 360, alpha: 1 })
      : (values.primary ?? '');

  return {
    popover: values.card ?? '',
    'popover-foreground': values['card-foreground'] ?? '',
    destructive: 'oklch(0.58 0.22 27)',
    'chart-1': values.primary ?? '',
    'chart-2': chart(35, 0.7),
    'chart-3': chart(-40, 0.6),
    'chart-4': chart(70, 0.78),
    'chart-5': values.accent ?? '',
    sidebar: values.card ?? '',
    'sidebar-foreground': values.foreground ?? '',
    'sidebar-primary': values.primary ?? '',
    'sidebar-primary-foreground': values['primary-foreground'] ?? '',
    'sidebar-accent': values.secondary ?? '',
    'sidebar-accent-foreground': values['secondary-foreground'] ?? '',
    'sidebar-border': values.border ?? '',
    'sidebar-ring': values.ring ?? '',
    ...values,
  };
}

function pickValues(values: ThemeValues, variables: readonly string[]): ThemeValues {
  const output: ThemeValues = {};

  for (const variable of variables) {
    output[normalizeVariableName(variable)] = values[normalizeVariableName(variable)] || '';
  }

  return output;
}

function normalizeValues(values: ThemeValues): ThemeValues {
  return Object.fromEntries(
    Object.entries(values || {}).map(([name, value]) => [
      normalizeVariableName(name),
      typeof value === 'string' ? value : String(value),
    ]),
  );
}

function slugify(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'preset'
  );
}
