import {
  DEFAULT_MODE_ID,
  collectVariablesFromModes,
  createDefaultMode,
  createModeId,
  cssVariableName,
  hasThemeVariable,
  modeLabelFromId,
  normalizeVariableName,
  type ThemeActivation,
  type ThemeDocument,
  type ThemeModeDefinition,
  type ThemeValues,
} from './theme';

export type ThemeParseError = {
  message: string;
  snippet: string;
  line: number;
  column: number;
};

export type ThemeParseResult = {
  document: ThemeDocument;
  errors: ThemeParseError[];
};

type ParsedBlock = {
  selector: string;
  body: string;
  bodyStart: number;
  media?: string;
};

export type SelectorInfo = {
  id: string;
  label: string;
  selector: string;
  activation?: ThemeActivation;
};

const DARK_MEDIA = /prefers-color-scheme:\s*dark/i;
const LIGHT_MEDIA = /prefers-color-scheme:\s*light/i;
/** At-rules that can wrap theme selectors. Everything else (@theme, @utility, @keyframes) is skipped. */
const WRAPPING_AT_RULE = /^@(?:media|layer|supports|container|scope)\b/i;

export function serializeThemeDocument(document: ThemeDocument, modeId?: string): string {
  return serializeModes(
    modeId ? document.modes.filter((mode) => mode.id === modeId) : document.modes,
    document.variables,
  );
}

/** Only the given values, under each mode's own selector. */
export function serializeOverrides(document: ThemeDocument, overrides: Record<string, ThemeValues>): string {
  const modes = document.modes
    .filter((mode) => Object.values(overrides[mode.id] ?? {}).some((value) => value.trim()))
    .map((mode) => ({ ...mode, values: overrides[mode.id] ?? {} }));
  return serializeModes(modes, document.variables);
}

function serializeModes(modes: readonly ThemeModeDefinition[], variables: readonly string[]): string {
  return modes
    .map((mode) => {
      const declarations = variables
        .filter((variable) => mode.values[variable]?.trim())
        .map((variable) => `  ${cssVariableName(variable)}: ${mode.values[variable]?.trim()};`)
        .join('\n');
      const rule = `${mode.selector || ':root'} {\n${declarations}\n}`;

      if (mode.activation?.type !== 'media') return rule;
      return `@media ${mode.activation.query} {\n${rule.replace(/^/gm, '  ')}\n}`;
    })
    .join('\n\n');
}

export function parseThemeCss(input: string): ThemeParseResult {
  const errors: ThemeParseError[] = [];
  const modes: ThemeModeDefinition[] = [];

  for (const block of collectBlocks(input, errors)) {
    const values = parseDeclarations(input, block, errors);
    if (!hasThemeVariable(values)) continue;

    const info = inferSelectorInfo(block.selector, block.media);
    const existing = modes.find((mode) => mode.id === info.id);
    if (existing) Object.assign(existing.values, values);
    else modes.push({ ...info, values, source: 'user' });
  }

  if (modes.length === 0 && input.trim() && errors.length === 0) {
    errors.push({
      message: 'No theme variables found. Paste blocks such as :root { --background: … }.',
      snippet: input.trim().slice(0, 160),
      line: 1,
      column: 1,
    });
  }

  const found = modes.length > 0 ? modes : [createDefaultMode()];

  return {
    document: {
      version: 1,
      variables: collectVariablesFromModes(found),
      modes: found,
      activeModeId: (found.find((mode) => mode.id === DEFAULT_MODE_ID) ?? found[0])?.id ?? DEFAULT_MODE_ID,
      updatedAt: Date.now(),
    },
    errors,
  };
}

/**
 * Describes the mode a selector stands for when it targets the page root.
 * Returns undefined for selectors that style something inside the page, such as `.dark .card`.
 */
export function readRootSelector(selector: string, media?: string): SelectorInfo | undefined {
  const unwrapped = selector
    .trim()
    .replace(/^:(?:is|where)\(([^(),]+)\)$/i, '$1')
    .replace(/^(.+?)\s+body$/i, '$1')
    .trim();
  const base = /^(?::root|html|body)(?::not\([^)]*\))?$/i.test(unwrapped);

  if (base && media && DARK_MEDIA.test(media)) return systemMode('dark', unwrapped, media);
  if (base && media && LIGHT_MEDIA.test(media)) return systemMode('light', unwrapped, media);
  if (base) return { id: DEFAULT_MODE_ID, label: 'Light', selector: unwrapped };
  if (/[\s>+~]/.test(unwrapped.replace(/\[[^\]]*\]/g, ''))) return undefined;

  const match = unwrapped.match(
    /^(:root|html|body)?(?:\.([\w-]+)|\[\s*(data-[\w-]+|theme|class)\s*[~|^$*]?=\s*["']?([^"'\]]+?)["']?\s*(?:[is]\s*)?\])$/i,
  );

  if (match) {
    const scope = match[1]?.toLowerCase();
    const target = scope === 'body' ? 'body' : scope ? 'html' : 'any';
    const className = match[2] ?? (match[3]?.toLowerCase() === 'class' ? match[4] : undefined);
    const value = className ?? match[4] ?? '';
    const id = createModeId(value);

    return {
      id,
      label: modeLabelFromId(id),
      selector: unwrapped,
      activation: className
        ? { type: 'class', target, value: className }
        : { type: 'attribute', target, name: match[3] ?? 'data-theme', value },
    };
  }

  if (!/^(?::root|html|body|\.|\[)/i.test(unwrapped) || /::|:(?!root|not|is|where)/i.test(unwrapped)) return undefined;

  const id = createModeId(unwrapped);
  return { id, label: modeLabelFromId(id), selector: unwrapped, activation: { type: 'selector', selector: unwrapped } };
}

export function inferSelectorInfo(selector: string, media?: string): SelectorInfo {
  const infos = splitTopLevel(selector, ',')
    .map((item) => readRootSelector(item, media))
    .filter((info): info is SelectorInfo => Boolean(info));
  const preferred = infos.find((info) => info.id === DEFAULT_MODE_ID) ?? infos[0];
  if (preferred) return preferred;

  const id = createModeId(selector);
  return {
    id,
    label: modeLabelFromId(id),
    selector: selector.trim(),
    activation: { type: 'selector', selector: selector.trim() },
  };
}

/** Splits on a separator, ignoring the ones inside quotes, brackets or parentheses. */
export function splitTopLevel(text: string, separator: ',' | ';'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);

    if (quote) {
      if (char === quote && text[index - 1] !== '\\') quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(' || char === '[') depth += 1;
    else if (char === ')' || char === ']') depth = Math.max(0, depth - 1);
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }

  parts.push(text.slice(start));
  return separator === ',' ? parts.map((part) => part.trim()).filter(Boolean) : parts;
}

function systemMode(scheme: 'dark' | 'light', selector: string, media: string): SelectorInfo {
  return {
    id: `system-${scheme}`,
    label: `System ${scheme}`,
    selector,
    activation: { type: 'media', query: media },
  };
}

function collectBlocks(source: string, errors: ThemeParseError[]): ParsedBlock[] {
  // Comments become spaces of the same length, so reported positions still match the source.
  const input = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  return readBlocks(input, 0, input.length, undefined);

  function readBlocks(text: string, from: number, to: number, media: string | undefined): ParsedBlock[] {
    const blocks: ParsedBlock[] = [];
    let cursor = from;

    while (cursor < to) {
      // Skip statements without a block, such as @import "tailwindcss";
      const statement = text.slice(cursor, to).match(/^\s*@[^{};]*;/);
      if (statement) {
        cursor += statement[0].length;
        continue;
      }

      const open = text.indexOf('{', cursor);
      if (open === -1 || open >= to) {
        const tail = text.slice(cursor, to).trim();
        if (tail) errors.push(createError(source, cursor, 'Theme text outside a selector block.', tail));
        break;
      }

      const selector = text.slice(cursor, open).trim();
      const close = findMatchingBrace(text, open);

      if (selector.includes('}')) {
        errors.push(createError(source, cursor, 'Unexpected closing brace before a selector.', selector));
      } else if (!selector) {
        errors.push(createError(source, open, 'Missing selector before a block.', text.slice(open, open + 40)));
      }

      if (close === -1) {
        errors.push(createError(source, open, 'Missing closing brace for a block.', text.slice(open, open + 80)));
        break;
      }

      if (WRAPPING_AT_RULE.test(selector)) {
        const query = selector.match(/^@media\s+(.+)$/is)?.[1]?.trim();
        blocks.push(...readBlocks(text, open + 1, close, query ?? media));
      } else if (!selector.startsWith('@')) {
        blocks.push({ selector, body: text.slice(open + 1, close), bodyStart: open + 1, media });
      }

      cursor = close + 1;
    }

    return blocks;
  }
}

function parseDeclarations(source: string, block: ParsedBlock, errors: ThemeParseError[]): ThemeValues {
  const values: ThemeValues = {};
  let position = block.bodyStart;

  for (const segment of splitTopLevel(block.body, ';')) {
    const declaration = segment.trim();
    const start = position + segment.length - segment.trimStart().length;
    position += segment.length + 1;
    if (!declaration.startsWith('--')) continue;

    const colon = declaration.indexOf(':');
    if (colon === -1) {
      errors.push(createError(source, start, 'This variable has no colon and value.', declaration));
      continue;
    }

    const name = normalizeVariableName(declaration.slice(0, colon));
    const value = declaration.slice(colon + 1).trim();

    if (!name || !value) {
      errors.push(createError(source, start, 'A variable needs both a name and a value.', declaration));
    } else if (/\n\s*--[\w-]+\s*:/.test(value)) {
      errors.push(
        createError(source, start, 'A semicolon is missing at the end of this line.', declaration.split('\n')[0] ?? ''),
      );
    } else {
      values[name] = value;
    }
  }

  return values;
}

function findMatchingBrace(input: string, open: number): number {
  let depth = 0;
  let quote = '';

  for (let index = open; index < input.length; index += 1) {
    const char = input.charAt(index);

    if (quote) {
      if (char === quote && input[index - 1] !== '\\') quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }

  return -1;
}

function createError(source: string, index: number, message: string, snippet: string): ThemeParseError {
  const lines = source.slice(0, Math.max(0, index)).split(/\r?\n/);

  return {
    message,
    snippet: snippet.trim().slice(0, 160),
    line: lines.length,
    column: (lines.at(-1)?.length ?? 0) + 1,
  };
}
