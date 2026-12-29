import { mount, unmount } from 'svelte';
import { get, writable } from 'svelte/store';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import ThemePanel from '../components/ThemePanel.svelte';
import { ACTION_STATUS_MESSAGE, TOGGLE_PANEL_MESSAGE } from '../lib/constant';
import { createThemeSession } from '../lib/theme-session';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  cssInjectionMode: 'ui',
  async main(ctx) {
    let hasTheme = false;
    const session = createThemeSession((available) => {
      hasTheme = available;
      reportAvailability(available);
    });
    const open = writable(false);
    let ui: ReturnType<typeof createPanelUi> | undefined;

    ctx.onInvalidated(session.destroy);
    // Coming back through the back/forward cache doesn't run this script again.
    ctx.addEventListener(window, 'pageshow', (event) => {
      if (event.persisted) reportAvailability(hasTheme);
    });

    const createPanelUi = () =>
      createShadowRootUi(ctx, {
        name: 'windpanel-theme-editor',
        position: 'overlay',
        alignment: 'top-right',
        zIndex: 2147483647,
        isolateEvents: true,
        onMount: (target) => mount(ThemePanel, { target, props: { session, open } }),
        onRemove: (panel) => {
          if (panel) void unmount(panel);
        },
      });

    browser.runtime.onMessage.addListener((message) => {
      if (message?.type !== TOGGLE_PANEL_MESSAGE) return;
      if (!hasTheme && !get(open)) return;

      void (async () => {
        ui ??= createPanelUi();
        const panel = await ui;
        if (!panel.mounted) {
          panel.mount();
          // Let the closed state paint once, so opening animates.
          requestAnimationFrame(() => requestAnimationFrame(() => open.set(true)));
        } else {
          open.update((value) => !value);
        }
      })();
    });
  },
});

function reportAvailability(hasTheme: boolean): void {
  void browser.runtime.sendMessage({ type: ACTION_STATUS_MESSAGE, hasTheme }).catch(() => {
    // The extension was updated or reloaded while this page stayed open.
  });
}
