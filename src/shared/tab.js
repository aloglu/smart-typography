import { browser } from "./browser.js";

export const CHECK_PAGE = "check-page";
export const SET_GLOBAL = "set-global";
export const SET_SITE = "set-site";

export async function hasContentScript(tabId) {
  if (typeof tabId !== "number") return false;
  try {
    return await browser.tabs.sendMessage(tabId, { type: CHECK_PAGE }) === true;
  } catch {
    // Restricted pages and existing tabs awaiting a reload have no content script.
    return false;
  }
}
