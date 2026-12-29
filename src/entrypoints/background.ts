import { ACTION_STATUS_MESSAGE, TOGGLE_PANEL_MESSAGE } from '../lib/constant';

const ENABLED_TITLE = 'Edit this page’s theme with WindPanel';
const DISABLED_TITLE = 'No Tailwind theme variables found on this page';

export default defineBackground(() => {
  // Firefox still builds as Manifest V2, where the toolbar button has its old name.
  const action = browser.action ?? browser.browserAction;

  // Off by default. The browser drops a tab's own state when it navigates to a new document, and
  // the content script turns the button back on once it finds a theme.
  void action.disable();

  browser.runtime.onMessage.addListener((message, sender) => {
    const tabId = sender.tab?.id;
    // Frames run no content script, but be explicit: only the page itself decides.
    if (message?.type !== ACTION_STATUS_MESSAGE || tabId == null || sender.frameId) return;

    void action.setTitle({ tabId, title: message.hasTheme ? ENABLED_TITLE : DISABLED_TITLE });
    void (message.hasTheme ? action.enable(tabId) : action.disable(tabId));
  });

  action.onClicked.addListener((tab) => {
    if (tab.id == null) return;
    browser.tabs.sendMessage(tab.id, { type: TOGGLE_PANEL_MESSAGE }).catch(() => {
      // No content script here, for example on a page opened before the extension was installed.
    });
  });
});
