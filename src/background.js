import { browser } from "./shared/browser.js";
import {
  affectsSettings, getSite, isEnabled, loadSettings, withSiteEnabled,
} from "./shared/settings.js";
import { hasContentScript, SET_GLOBAL, SET_SITE } from "./shared/tab.js";

const TITLE = "Smart Typography";
let pendingWrite = Promise.resolve();
let pendingTitleUpdate = Promise.resolve();

browser.runtime.onMessage.addListener((message) => {
  if (message?.type !== SET_GLOBAL && message?.type !== SET_SITE) return undefined;
  if (typeof message.enabled !== "boolean") return undefined;
  const site = message.type === SET_SITE ? getSite(message.origin) : null;
  if (message.type === SET_SITE && (!site || site.origin !== message.origin)) return undefined;

  const write = pendingWrite.then(async () => {
    if (message.type === SET_GLOBAL) {
      await browser.storage.local.set({ enabled: message.enabled });
    } else {
      const settings = await loadSettings(browser.storage);
      const overrides = withSiteEnabled(settings, site.origin, message.enabled);
      // Commit the merged overrides and clear legacy data in the same write.
      await browser.storage.local.set({ overrides, disabledOrigins: {} });
    }
    return true;
  });
  pendingWrite = write.catch(() => {});
  return write;
});

browser.storage.onChanged.addListener((changes, area) => {
  if (affectsSettings(changes, area)) queueTitleUpdate();
});
browser.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "complete") queueTitleUpdate(tabId);
});
browser.tabs.onActivated.addListener(({ tabId }) => queueTitleUpdate(tabId));
browser.runtime.onInstalled.addListener(() => queueTitleUpdate());
browser.runtime.onStartup.addListener(() => queueTitleUpdate());

function queueTitleUpdate(tabId) {
  pendingTitleUpdate = pendingTitleUpdate.then(async () => {
    const [settings, tabs] = await Promise.all([
      loadSettings(browser.storage),
      tabId === undefined ? browser.tabs.query({}) : browser.tabs.get(tabId).then((tab) => [tab]),
    ]);
    await Promise.all(tabs.map((tab) => updateTitle(tab, settings)));
  }).catch((error) => console.warn("Could not update toolbar status", error));
}

async function updateTitle(tab, settings) {
  if (typeof tab.id !== "number") return;
  const available = await hasContentScript(tab.id);
  const state = available
    ? (isEnabled(settings, getSite(tab.url)?.origin) ? "On" : "Off")
    : "Unavailable on this page";
  try {
    await browser.action.setTitle({ tabId: tab.id, title: `${TITLE} · ${state}` });
  } catch {
    // The tab may have closed while its status was being checked.
  }
}
