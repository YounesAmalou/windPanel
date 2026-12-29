import { isHslChannels } from './color';

export const THEME_VARIABLES = [
  'background',
  'foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'border',
  'input',
  'ring',
  'sidebar',
  'sidebar-foreground',
  'sidebar-primary',
  'sidebar-primary-foreground',
  'sidebar-accent',
  'sidebar-accent-foreground',
  'sidebar-border',
  'sidebar-ring',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
  'radius',
  'shadow-2xs',
  'shadow-xs',
  'shadow-sm',
  'shadow',
  'shadow-md',
  'shadow-lg',
  'shadow-xl',
  'shadow-2xl',
  'font-sans',
  'font-heading',
] as const;

export const DEFAULT_MODE_ID = 'base';

/** What every shadcn-style theme defines. Shadows, charts and sidebar tokens are optional. */
export const REQUIRED_THEME_VARIABLES = ['background', 'foreground', 'primary'] as const;

export type BuiltInThemeVariable = (typeof THEME_VARIABLES)[number];
export type ThemeModeId = string;
export type ThemeValues = Record<string, string>;
export type ThemeModeSource = 'computed' | 'css-rule' | 'preset' | 'user';
export type VariableGroupId = 'colors' | 'sidebar' | 'charts' | 'shape' | 'typography' | 'misc';

/** 'any' is a bare selector such as `.dark`, which a site may put on html or body. */
export type ActivationTarget = 'html' | 'body' | 'any';

export type ThemeActivation =
  | { type: 'class'; target: ActivationTarget; value: string }
  | { type: 'attribute'; target: ActivationTarget; name: string; value: string }
  | { type: 'media'; query: string }
  | { type: 'selector'; selector: string };

export type ThemeModeDefinition = {
  id: ThemeModeId;
  label: string;
  selector: string;
  activation?: ThemeActivation;
  /** Other selectors that switch the same mode on, as in `.dark, [data-theme="dark"]`. */
  aliases?: ThemeActivation[];
  values: ThemeValues;
  source: ThemeModeSource;
};

export type ThemeDocument = {
  version: 1;
  variables: string[];
  modes: ThemeModeDefinition[];
  activeModeId: ThemeModeId;
  updatedAt: number;
};

export type VariableGroup = {
  id: VariableGroupId;
  label: string;
  variables: string[];
};

export const VARIABLE_GROUP_LABELS: Record<VariableGroupId, string> = {
  colors: 'Colors',
  sidebar: 'Sidebar',
  charts: 'Charts',
  shape: 'Radius and shadows',
  typography: 'Typography',
  misc: 'Other variables',
};

export function cssVariableName(name: string): string {
  return `--${normalizeVariableName(name)}`;
}

export function normalizeVariableName(name: string): string {
  return name.trim().replace(/^--/, '');
}

export function createDefaultMode(values: ThemeValues = {}): ThemeModeDefinition {
  return {
    id: DEFAULT_MODE_ID,
    label: 'Light',
    selector: ':root',
    values: { ...values },
    source: 'computed',
  };
}

export function createThemeDocument(modes: ThemeModeDefinition[] = [createDefaultMode()]): ThemeDocument {
  const normalizedModes = modes.length > 0 ? modes.map(cloneThemeMode) : [createDefaultMode()];
  const variables = collectVariablesFromModes(normalizedModes);
  const activeModeId = normalizedModes.some((mode) => mode.id === DEFAULT_MODE_ID)
    ? DEFAULT_MODE_ID
    : normalizedModes[0]?.id || DEFAULT_MODE_ID;

  return {
    version: 1,
    variables,
    modes: normalizedModes,
    activeModeId,
    updatedAt: Date.now(),
  };
}

export function cloneThemeMode(mode: ThemeModeDefinition): ThemeModeDefinition {
  return {
    ...mode,
    activation: mode.activation ? { ...mode.activation } : undefined,
    aliases: mode.aliases?.map((alias) => ({ ...alias })),
    values: { ...mode.values },
  };
}

export function cloneThemeDocument(document: ThemeDocument): ThemeDocument {
  return {
    version: 1,
    variables: [...document.variables],
    modes: document.modes.map(cloneThemeMode),
    activeModeId: document.activeModeId,
    updatedAt: document.updatedAt,
  };
}

export function getMode(document: ThemeDocument, modeId: ThemeModeId): ThemeModeDefinition | undefined {
  return document.modes.find((mode) => mode.id === modeId);
}

export function getActiveMode(document: ThemeDocument): ThemeModeDefinition {
  return getMode(document, document.activeModeId) || document.modes[0] || createDefaultMode();
}

export function hasDetectedTheme(document: ThemeDocument): boolean {
  return document.modes.some((mode) => hasRequiredThemeVariables(mode.values));
}

export function hasRequiredThemeVariables(values: ThemeValues): boolean {
  return REQUIRED_THEME_VARIABLES.every((variable) => {
    const value = values[variable];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

export function hasThemeVariable(values: ThemeValues): boolean {
  return THEME_VARIABLES.some((variable) => values[variable]?.trim());
}

export function mergeVariables(...groups: readonly string[][]): string[] {
  const known = new Set<string>(THEME_VARIABLES);
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const group of groups) {
    for (const value of group) {
      const variable = normalizeVariableName(value);
      if (!variable || seen.has(variable)) continue;

      seen.add(variable);
      merged.push(variable);
    }
  }

  return merged.sort((a, b) => {
    const aKnown = known.has(a as BuiltInThemeVariable);
    const bKnown = known.has(b as BuiltInThemeVariable);

    if (aKnown && bKnown) {
      return THEME_VARIABLES.indexOf(a as BuiltInThemeVariable) - THEME_VARIABLES.indexOf(b as BuiltInThemeVariable);
    }

    if (aKnown) return -1;
    if (bKnown) return 1;
    return a.localeCompare(b);
  });
}

export function collectVariablesFromModes(modes: readonly ThemeModeDefinition[]): string[] {
  return mergeVariables(...modes.map((mode) => Object.keys(mode.values)));
}

export function createModeId(labelOrSelector: string): ThemeModeId {
  const normalized = labelOrSelector
    .trim()
    .replace(/^[:.#]+/, '')
    .replace(/["']/g, '')
    .replace(/\[(?:data-theme|data-mode|data-color-scheme|theme)=?([^\]]*)\]/i, '$1')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  return normalized || DEFAULT_MODE_ID;
}

export function modeLabelFromId(id: string): string {
  if (id === DEFAULT_MODE_ID) return 'Light';

  return id
    .split(/[-_]+/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function groupThemeVariables(variables: readonly string[]): VariableGroup[] {
  const groups: Record<VariableGroupId, string[]> = {
    colors: [],
    sidebar: [],
    charts: [],
    shape: [],
    typography: [],
    misc: [],
  };

  for (const value of variables) {
    const variable = normalizeVariableName(value);
    groups[getVariableGroupId(variable)].push(variable);
  }

  return (Object.keys(groups) as VariableGroupId[])
    .map((id) => ({
      id,
      label: VARIABLE_GROUP_LABELS[id],
      variables: groups[id],
    }))
    .filter((group) => group.variables.length > 0);
}

export function getVariableGroupId(variable: string): VariableGroupId {
  const value = normalizeVariableName(variable).toLowerCase();

  if (value.startsWith('sidebar')) return 'sidebar';
  if (value.startsWith('chart')) return 'charts';
  if (/radius|shadow/.test(value)) return 'shape';
  if (/font|heading|letter|line-height|leading|tracking|^text-/.test(value)) return 'typography';
  if (
    /^(?:primary|secondary|muted|accent|destructive|card|popover|input|ring)(?:-|$)|background|foreground|border/.test(
      value,
    )
  ) {
    return 'colors';
  }

  return 'misc';
}

export function isLikelyColorValue(value: string): boolean {
  const trimmed = value.trim();
  if (isHslChannels(trimmed) || trimmed.startsWith('#')) return true;
  return /^(?:oklch|oklab|lch|lab|rgba?|hsla?|hwb|color|color-mix|light-dark)\(/i.test(trimmed);
}

export function isLikelyColorVariable(variable: string, value = ''): boolean {
  const name = normalizeVariableName(variable).toLowerCase();
  if (/radius|font|shadow|width|size|spacing/.test(name)) return false;
  if (value && isLikelyColorValue(value)) return true;

  return (
    /color|background|foreground|primary|secondary|muted|accent|destructive|border|ring|chart|sidebar/.test(name) ||
    ['input', 'card', 'popover'].includes(name)
  );
}
