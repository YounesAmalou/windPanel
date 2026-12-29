import {
  DEFAULT_MODE_ID,
  THEME_VARIABLES,
  collectVariablesFromModes,
  createDefaultMode,
  cssVariableName,
  hasRequiredThemeVariables,
  hasThemeVariable,
  normalizeVariableName,
  type ThemeActivation,
  type ThemeDocument,
  type ThemeModeDefinition,
  type ThemeValues,
} from './theme';
import { readRootSelector, splitTopLevel } from './theme-css';

const THEME_ATTRIBUTE_NAMES = ['data-theme', 'data-mode', 'data-color-scheme', 'theme'];

/** Switches this page has been seen using, so WindPanel flips the same one the page's toggle does. */
const seenOn = new Map<string, 'html' | 'body'>();

/**
 * Reads the page's theme. `overridden` lists variables WindPanel is overriding right now: their
 * computed value is ours, so the stylesheet value (or the last known one) is used instead.
 */
export function detectThemeDocument(
  overridden: ReadonlySet<string> = new Set(),
  previous?: ThemeDocument,
): ThemeDocument {
  const modes = readModesFromStyleSheets();
  const computed = readComputedThemeValues(modes);
  let base = modes.find((mode) => mode.id === DEFAULT_MODE_ID);

  // Cross-origin stylesheets can't be read, but their computed values can.
  if (!base && hasRequiredThemeVariables(computed)) {
    base = createDefaultMode();
    modes.unshift(base);
  }

  if (!base || !hasRequiredThemeVariables({ ...computed, ...base.values })) return emptyDocument();

  const activeModeId = detectActiveModeId(modes);
  const active = modes.find((mode) => mode.id === activeModeId) ?? base;

  for (const variable of Object.keys(computed)) {
    const declared = active.values[variable];
    if (!declared && active !== base) continue;

    if (overridden.has(variable)) {
      const known = declared ?? previous?.modes.find((mode) => mode.id === active.id)?.values[variable];
      if (known) active.values[variable] = known;
    } else if (!declared?.includes('var(')) {
      active.values[variable] = computed[variable] ?? '';
    }
  }

  if (modes.length === 1) base.label = 'Default';
  else if (modes.some((mode) => mode.id === 'light')) base.label = 'Default';

  return {
    version: 1,
    variables: collectVariablesFromModes(modes),
    modes,
    activeModeId: active.id,
    updatedAt: Date.now(),
  };
}

export function detectActiveModeId(modes: readonly ThemeModeDefinition[]): string {
  const active = modes.filter((mode) => mode.id !== DEFAULT_MODE_ID && activationsOf(mode).some(activationMatches));
  // A class or attribute is a deliberate choice, so it wins over the system preference.
  return (active.find((mode) => mode.activation?.type !== 'media') ?? active[0])?.id ?? DEFAULT_MODE_ID;
}

/** Switches the page the way its own toggle would, leaving unrelated classes and attributes alone. */
export function applyWebsiteMode(modes: readonly ThemeModeDefinition[], modeId: string): void {
  const selected = modes.find((mode) => mode.id === modeId);
  if (!selected) return;

  for (const mode of modes) {
    for (const activation of activationsOf(mode)) {
      if (mode === selected && activation === selected.activation) continue;

      for (const element of activationElements(activation)) {
        if (activation.type === 'class') {
          element.classList.remove(activation.value);
          if (!element.getAttribute('class')) element.removeAttribute('class');
        } else if (activation.type === 'attribute' && element.getAttribute(activation.name) === activation.value) {
          element.removeAttribute(activation.name);
        }
      }
    }
  }

  const activation = selected.activation;
  if (activation?.type !== 'class' && activation?.type !== 'attribute') return;

  const onBody =
    activation.target === 'body' || (activation.target === 'any' && seenOn.get(JSON.stringify(activation)) === 'body');
  const element = onBody ? document.body : document.documentElement;
  if (activation.type === 'class') element.classList.add(activation.value);
  else element.setAttribute(activation.name, activation.value);
}

/** `onModeChange` runs before the next paint; `onStyleChange` is debounced. */
export function watchWebsiteTheme(onModeChange: () => void, onStyleChange: () => void): () => void {
  let timeout: number | undefined;
  const schedule = () => {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(onStyleChange, 120);
  };
  const modeChanged = () => {
    onModeChange();
    schedule();
  };

  const attributes = new MutationObserver(modeChanged);
  const styles = new MutationObserver(schedule);
  const media = window.matchMedia('(prefers-color-scheme: dark)');

  for (const element of [document.documentElement, document.body]) {
    // Sites invent their own data attributes, so watch them all but skip style, which WindPanel writes.
    if (element) attributes.observe(element, { attributes: true, attributeFilter: attributeNames(element) });
  }
  if (document.head) {
    styles.observe(document.head, { childList: true, characterData: true, subtree: true });
    // A stylesheet link is in the DOM before its rules are.
    document.head.addEventListener('load', schedule, true);
  }
  media.addEventListener('change', modeChanged);

  return () => {
    window.clearTimeout(timeout);
    attributes.disconnect();
    styles.disconnect();
    document.head?.removeEventListener('load', schedule, true);
    media.removeEventListener('change', modeChanged);
  };
}

function attributeNames(element: Element): string[] {
  const own = element.getAttributeNames().filter((name) => name.startsWith('data-'));
  return [...new Set(['class', ...THEME_ATTRIBUTE_NAMES, ...own])];
}

function readModesFromStyleSheets(): ThemeModeDefinition[] {
  const modes = new Map<string, ThemeModeDefinition>();

  const readRules = (rules: CSSRuleList, media?: string): void => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSStyleRule) {
        readStyleRule(rule, media, modes);
      } else if (rule instanceof CSSMediaRule) {
        const query = rule.media.mediaText;
        if (query.includes('prefers-color-scheme')) readRules(rule.cssRules, query);
        else if (window.matchMedia(query).matches) readRules(rule.cssRules, media);
      } else if (rule instanceof CSSImportRule) {
        readSheet(rule.styleSheet);
      } else if ('cssRules' in rule) {
        readRules((rule as CSSGroupingRule).cssRules, media);
      }
    }
  };
  const readSheet = (sheet: CSSStyleSheet | null): void => {
    try {
      if (sheet && !sheet.disabled) readRules(sheet.cssRules);
    } catch {
      // Cross-origin stylesheets can't be read. Computed styles remain the fallback.
    }
  };

  for (const sheet of [...Array.from(document.styleSheets), ...(document.adoptedStyleSheets ?? [])]) readSheet(sheet);

  return Array.from(modes.values()).filter((mode) => mode.id === DEFAULT_MODE_ID || isPageMode(mode));
}

function readStyleRule(rule: CSSStyleRule, media: string | undefined, modes: Map<string, ThemeModeDefinition>): void {
  const values = readCustomProperties(rule.style);
  if (!hasThemeVariable(values)) return;

  const infos = splitTopLevel(rule.selectorText, ',').flatMap((selector) => readRootSelector(selector, media) ?? []);
  const primary = infos.find((info) => info.id === DEFAULT_MODE_ID) ?? infos[0];
  if (!primary) return;

  const existing = modes.get(primary.id);
  const mode: ThemeModeDefinition = existing ?? { ...primary, aliases: [], values: {}, source: 'css-rule' };
  Object.assign(mode.values, values);

  // `:root, .light` and `.dark, [data-theme="dark"]` are one mode with several switches.
  for (const { activation } of infos) {
    if (!activation) continue;
    const key = JSON.stringify(activation);
    if (matchesOn(document.documentElement, activation)) seenOn.set(key, 'html');
    else if (matchesOn(document.body, activation)) seenOn.set(key, 'body');
    if (activationsOf(mode).some((known) => JSON.stringify(known) === key)) continue;

    if (!mode.activation) mode.activation = activation;
    else if (preference(activation) > preference(mode.activation)) {
      mode.aliases?.push(mode.activation);
      mode.activation = activation;
    } else mode.aliases?.push(activation);
  }

  modes.set(primary.id, mode);
}

function preference(activation: ThemeActivation): number {
  if (seenOn.has(JSON.stringify(activation))) return 2;
  return activation.type === 'attribute' &&
    activationElements(activation).some((el) => el.hasAttribute(activation.name))
    ? 1
    : 0;
}

/** Tells a theme mode from a component that restyles a couple of tokens for itself. */
function isPageMode(mode: ThemeModeDefinition): boolean {
  if (mode.values.background && mode.values.foreground) return true;
  if (activationsOf(mode).some(activationMatches)) return true;
  return (
    Boolean(mode.values.primary) &&
    activationsOf(mode).some(
      (item) =>
        item.type === 'attribute' ||
        item.type === 'media' ||
        (item.type === 'class' && /theme|dark|light/i.test(item.value)),
    )
  );
}

function readComputedThemeValues(modes: readonly ThemeModeDefinition[]): ThemeValues {
  const style = getComputedStyle(document.body ?? document.documentElement);
  const values: ThemeValues = {};

  for (const variable of new Set([...THEME_VARIABLES, ...modes.flatMap((mode) => Object.keys(mode.values))])) {
    const value = style.getPropertyValue(cssVariableName(variable)).trim();
    if (value) values[variable] = value;
  }

  return values;
}

function readCustomProperties(style: CSSStyleDeclaration): ThemeValues {
  const values: ThemeValues = {};

  for (const property of Array.from(style)) {
    if (!property.startsWith('--') || property.startsWith('--tw-')) continue;
    values[normalizeVariableName(property)] = style.getPropertyValue(property).trim();
  }

  return values;
}

function emptyDocument(): ThemeDocument {
  return { version: 1, variables: [], modes: [], activeModeId: DEFAULT_MODE_ID, updatedAt: Date.now() };
}

function activationsOf(mode: ThemeModeDefinition): ThemeActivation[] {
  return [...(mode.activation ? [mode.activation] : []), ...(mode.aliases ?? [])];
}

function activationMatches(activation: ThemeActivation): boolean {
  if (activation.type === 'media') return window.matchMedia(activation.query).matches;
  return activationElements(activation).some((element) => matchesOn(element, activation));
}

function activationElements(activation: ThemeActivation): HTMLElement[] {
  const target = activation.type === 'class' || activation.type === 'attribute' ? activation.target : 'any';
  const elements: (HTMLElement | null)[] = [];
  if (target !== 'body') elements.push(document.documentElement);
  if (target !== 'html') elements.push(document.body);
  return elements.filter((element): element is HTMLElement => Boolean(element));
}

function matchesOn(element: HTMLElement | null, activation: ThemeActivation): boolean {
  if (!element) return false;
  if (activation.type === 'class') return element.classList.contains(activation.value);
  if (activation.type === 'attribute') return element.getAttribute(activation.name) === activation.value;
  if (activation.type === 'media') return false;

  try {
    return element.matches(activation.selector);
  } catch {
    return false;
  }
}
