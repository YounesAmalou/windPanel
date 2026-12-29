import { writable, type Readable } from 'svelte/store';
import {
  cloneThemeDocument,
  cloneThemeMode,
  collectVariablesFromModes,
  createThemeDocument,
  cssVariableName,
  hasDetectedTheme,
  mergeVariables,
  type ThemeDocument,
  type ThemeModeDefinition,
  type ThemeValues,
} from './theme';
import { applyWebsiteMode, detectActiveModeId, detectThemeDocument, watchWebsiteTheme } from './theme-detect';

/** What the user changed, per mode. The page's own values are never copied in here. */
export type ThemeOverrides = Record<string, ThemeValues>;

export type ThemeSession = {
  /** The page's theme with the user's changes on top. */
  theme: Readable<ThemeDocument>;
  /** The page's theme as its own CSS defines it. */
  pageTheme: Readable<ThemeDocument>;
  overrides: Readable<ThemeOverrides>;
  canUndo: Readable<boolean>;
  setMode: (modeId: string) => void;
  setValue: (modeId: string, variable: string, value: string) => void;
  setValues: (changes: ThemeOverrides) => void;
  /** Turns a parsed theme into changes. `replace` drops the changes made before it. */
  importDocument: (document: ThemeDocument, replace?: boolean) => void;
  reset: (modeId?: string, variable?: string) => void;
  undo: () => void;
  destroy: () => void;
};

const HISTORY_LIMIT = 100;
/** Dragging a slider is one change, not a hundred. */
const COALESCE_MS = 700;

export function createThemeSession(onAvailabilityChange: (hasTheme: boolean) => void = () => {}): ThemeSession {
  let page = detectThemeDocument();
  let importedModes: ThemeModeDefinition[] = [];
  let changes: ThemeOverrides = {};
  let history: ThemeOverrides[] = [];
  let lastEdit = { key: '', at: 0 };
  let activeModeId = page.activeModeId;
  /** The page's own state. The panel may be previewing a mode the page can't switch to. */
  let pageModeId = page.activeModeId;
  let available = hasDetectedTheme(page);
  const painter = createOverridePainter();

  const theme = writable(createThemeDocument());
  const pageTheme = writable(page);
  const overrides = writable(changes);
  const canUndo = writable(false);

  render();
  onAvailabilityChange(available);

  const stopWatching = watchWebsiteTheme(
    () => {
      // The page was toggled by its own controls: follow it before the next paint.
      if (followPage(detectActiveModeId(page.modes))) render();
    },
    () => {
      page = detectThemeDocument(painter.painted(), page);
      followPage(page.activeModeId);
      // An edit that made it into the site's own CSS is no longer a change.
      changes = withoutRedundant(changes, page);
      render();

      const next = hasDetectedTheme(page);
      if (next !== available) {
        available = next;
        onAvailabilityChange(next);
      }
    },
  );

  function render(): void {
    const merged = cloneThemeDocument(page);
    merged.modes.push(...importedModes.filter((mode) => !isPageMode(mode.id)).map(cloneThemeMode));
    for (const mode of merged.modes) Object.assign(mode.values, changes[mode.id]);
    merged.variables = mergeVariables(page.variables, collectVariablesFromModes(merged.modes));
    if (!merged.modes.some((mode) => mode.id === activeModeId)) activeModeId = page.activeModeId;
    merged.activeModeId = activeModeId;

    // The page can't switch to an imported or system mode by itself, so paint all of its values.
    const live = detectActiveModeId(page.modes) === activeModeId;
    painter.paint(
      live ? (changes[activeModeId] ?? {}) : (merged.modes.find((mode) => mode.id === activeModeId)?.values ?? {}),
    );

    theme.set(merged);
    pageTheme.set(page);
    overrides.set(changes);
    canUndo.set(history.length > 0);
  }

  function followPage(modeId: string): boolean {
    if (modeId === pageModeId) return false;
    pageModeId = modeId;
    activeModeId = modeId;
    return true;
  }

  function isPageMode(modeId: string): boolean {
    return page.modes.some((mode) => mode.id === modeId);
  }

  function commit(next: ThemeOverrides, key = ''): void {
    const now = Date.now();
    if (!key || key !== lastEdit.key || now - lastEdit.at > COALESCE_MS) {
      history = [...history, changes].slice(-HISTORY_LIMIT);
    }
    lastEdit = { key, at: now };
    changes = withoutRedundant(next, page);
    render();
  }

  function setValues(next: ThemeOverrides): void {
    const merged = { ...changes };
    for (const [modeId, values] of Object.entries(next)) merged[modeId] = { ...merged[modeId], ...values };
    commit(merged);
  }

  return {
    theme,
    pageTheme,
    overrides,
    canUndo,
    setValues,
    setMode(modeId) {
      activeModeId = modeId;
      if (isPageMode(modeId)) applyWebsiteMode(page.modes, modeId);
      pageModeId = detectActiveModeId(page.modes);
      render();
    },
    setValue(modeId, variable, value) {
      commit({ ...changes, [modeId]: { ...changes[modeId], [variable]: value } }, `${modeId}/${variable}`);
    },
    importDocument(document, replace = false) {
      const next: ThemeOverrides = {};
      for (const mode of document.modes) {
        const known = page.modes.find((item) => item.id === mode.id || item.selector === mode.selector);
        if (!known)
          importedModes = [
            ...importedModes.filter((item) => item.id !== mode.id),
            { ...cloneThemeMode(mode), values: {} },
          ];
        next[known?.id ?? mode.id] = mode.values;
      }
      if (replace) commit(next);
      else setValues(next);
    },
    reset(modeId, variable) {
      if (!modeId) return commit({});
      const values = { ...changes[modeId] };
      if (variable) delete values[variable];
      commit({ ...changes, [modeId]: variable ? values : {} });
    },
    undo() {
      const previous = history.at(-1);
      if (!previous) return;
      history = history.slice(0, -1);
      lastEdit = { key: '', at: 0 };
      changes = previous;
      render();
    },
    destroy() {
      stopWatching();
      painter.paint({});
    },
  };
}

export function countOverrides(overrides: ThemeOverrides): number {
  return Object.values(overrides).reduce((total, values) => total + Object.keys(values).length, 0);
}

export function withoutRedundant(overrides: ThemeOverrides, page: ThemeDocument): ThemeOverrides {
  const next: ThemeOverrides = {};

  for (const [modeId, values] of Object.entries(overrides)) {
    const pageValues = page.modes.find((mode) => mode.id === modeId)?.values ?? {};
    const kept = Object.entries(values).filter(
      ([variable, value]) => value.trim() !== (pageValues[variable] ?? '').trim(),
    );
    if (kept.length > 0) next[modeId] = Object.fromEntries(kept);
  }

  return next;
}

/** Writes only the changed variables to html and body, and puts back what was there before. */
function createOverridePainter() {
  const before = new Map<string, { element: HTMLElement; property: string; value: string; priority: string }>();
  let current: ThemeValues = {};

  return {
    painted: () => new Set(Object.keys(current)),
    paint(values: ThemeValues) {
      const next = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
      const targets = { html: document.documentElement, body: document.body };

      for (const [key, original] of before) {
        const variable = key.slice(key.indexOf(' ') + 1);
        if (variable in next) continue;
        if (original.value) original.element.style.setProperty(original.property, original.value, original.priority);
        else original.element.style.removeProperty(original.property);
        if (!original.element.getAttribute('style')) original.element.removeAttribute('style');
        before.delete(key);
      }

      for (const [variable, value] of Object.entries(next)) {
        const property = cssVariableName(variable);
        for (const [name, element] of Object.entries(targets)) {
          const key = `${name} ${variable}`;
          if (!before.has(key)) {
            before.set(key, {
              element,
              property,
              value: element.style.getPropertyValue(property),
              priority: element.style.getPropertyPriority(property),
            });
          }
          // Skips values already in place, so nothing repaints for no reason.
          if (current[variable] !== value || !element.style.getPropertyValue(property)) {
            element.style.setProperty(property, value, 'important');
          }
        }
      }

      current = next;
    },
  };
}
