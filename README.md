# WindPanel

Edit any Tailwind theme, live. WindPanel is a browser extension that finds the theme variables of the page you are on, changes them as you type, and gives you the CSS to keep.

[Try it in your browser](https://windpanel.yousen.dev) or [add it to Chrome](https://chromewebstore.google.com/detail/windpanel/hepmnijmdodolakjcndomnljmpnmhhmo).

![WindPanel docked beside a sample app](docs/panel.png)

## What it does

- Works on any page whose CSS defines `--background`, `--foreground` and `--primary`, as shadcn/ui and most Tailwind themes do.
- Reads every mode the page has, whether it is a class, a data attribute or the system setting, and switches between them.
- Edits colors, radius, shadows and fonts, with contrast ratios, undo and per-variable reset.
- Saves presets, and accepts a pasted `globals.css`.
- Copies only what you changed, under the right selectors.

The extension collects nothing: see [PRIVACY.md](PRIVACY.md).

## Development

You need [Bun](https://bun.com) 1.5 or later.

```bash
bun install
bun install --cwd demo
bun run dev
```

`bun run dev` starts the site on http://localhost:4321 and opens a browser with the extension loaded on `/extension-demo`.

| Command                       | What it does                                        |
| ----------------------------- | --------------------------------------------------- |
| `bun run ci`                  | Types, lint, tests and formatting, all from Bun     |
| `bun run fmt`                 | Format everything                                   |
| `bun run build`               | Build the extension into `.output/chrome-mv3`       |
| `bun run build:firefox`       | Build it for Firefox                                |
| `bun run zip`                 | Package it for the Chrome Web Store                 |
| `bun run build:demo`          | Build the site into `demo/dist`                     |
| `docker build -t windpanel .` | Build the site as an nginx image, as it is deployed |

## Where things are

- `src/lib/theme-detect.ts` finds the theme and its modes in the page's stylesheets.
- `src/lib/theme-session.ts` holds your changes and writes them to the page.
- `src/components/` is the panel, shared by the extension and the site.
- `src/entrypoints/` connects it to the browser.
- `demo/` is the website, including the sample app used for testing.
