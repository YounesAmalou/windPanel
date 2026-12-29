import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-svelte'],
  manifest: ({ browser, manifestVersion }) => ({
    name: 'WindPanel',
    description: 'Edit the Tailwind CSS theme variables of any page, live, then copy the CSS.',
    permissions: ['storage'],
    action: {
      default_title: 'No Tailwind theme variables found on this page',
    },
    commands: {
      [manifestVersion === 2 ? '_execute_browser_action' : '_execute_action']: {
        suggested_key: { default: 'Alt+Shift+W' },
      },
    },
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: { data_collection_permissions: { required: ['none'] } },
      },
    }),
  }),
  webExt: {
    startUrls: ['http://localhost:4321/extension-demo'],
  },
});
