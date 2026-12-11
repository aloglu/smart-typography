import { browser } from "../shared/browser.js";
import { getSite, isEnabled, watchSettings } from "../shared/settings.js";
import { hasContentScript, SET_GLOBAL, SET_SITE } from "../shared/tab.js";

const globalSwitch = document.getElementById("global");
const siteSwitch = document.getElementById("site");
const siteDetail = document.getElementById("site-detail");
const status = document.getElementById("status");

let settings;
let site;
let checkingTab = true;
let saving = false;
let settingsLoadFailed = false;
let ready = false;

const refreshSettings = watchSettings(browser.storage, (stored) => {
  settings = stored;
  settingsLoadFailed = false;
  render();
}, () => {
  settingsLoadFailed = true;
  showStatus("Could not load settings.");
  render();
});

browser.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
  const currentSite = getSite(tab?.url);
  if (currentSite && await hasContentScript(tab.id)) site = currentSite;
}).catch(() => {
  showStatus("Could not check the current site.");
}).finally(() => {
  checkingTab = false;
  render();
});

globalSwitch.addEventListener("change", () => {
  void save({ type: SET_GLOBAL, enabled: globalSwitch.checked });
});
siteSwitch.addEventListener("change", () => {
  if (site) void save({ type: SET_SITE, origin: site.origin, enabled: siteSwitch.checked });
});

async function save(message) {
  if (saving) {
    render();
    return;
  }
  saving = true;
  showStatus("");
  try {
    if (await browser.runtime.sendMessage(message) !== true) throw new Error("Missing save confirmation");
    await refreshSettings();
  } catch {
    showStatus("Could not save the setting. Try again.");
  } finally {
    saving = false;
    render();
  }
}

function render() {
  globalSwitch.disabled = !settings;
  if (settings) globalSwitch.checked = settings.enabled;

  siteSwitch.disabled = !site || !settings;
  siteSwitch.checked = Boolean(site && settings && isEnabled(settings, site.origin));
  if (checkingTab || (site && !settings && !settingsLoadFailed)) {
    siteDetail.textContent = "Loading…";
  } else if (site && !settings) {
    siteDetail.textContent = "Setting unavailable";
  } else if (!site) {
    siteDetail.textContent = "Unavailable on this page";
  } else {
    const override = settings.overrides[site.origin];
    const label = override === "enabled" ? "Always on" : override === "disabled" ? "Always off" : "Uses global setting";
    siteDetail.textContent = `${site.host} · ${label}`;
  }

  if (!ready && settings && !checkingTab) {
    ready = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.documentElement.dataset.ready = "true";
    }));
  }
}

function showStatus(message) {
  status.textContent = message;
  status.hidden = !message;
}
