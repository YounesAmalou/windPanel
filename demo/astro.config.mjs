import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://windpanel.yousen.dev',
  integrations: [svelte()],
  vite: {
    plugins: [tailwindcss()],
    // The live panel is the extension's own source, one folder up.
    server: { fs: { allow: ['..'] } },
    resolve: { dedupe: ['svelte'] },
  },
});
