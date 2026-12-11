export const SETTINGS_KEYS = ["enabled", "overrides", "disabledOrigins"];

export function getSite(url) {
  try {
    const { protocol, origin, host } = new URL(url);
    if (protocol === "http:" || protocol === "https:") return { origin, host };
  } catch {
    // The browser may omit the URL for some tabs.
  }
  return null;
}

export function normalizeSettings(stored) {
  const overrides = {};
  for (const [origin, value] of Object.entries(stored.disabledOrigins ?? {})) {
    if (value === true && getSite(origin)?.origin === origin) overrides[origin] = "disabled";
  }
  for (const [origin, value] of Object.entries(stored.overrides ?? {})) {
    if (getSite(origin)?.origin !== origin) continue;
    if (value === "enabled" || value === true) overrides[origin] = "enabled";
    if (value === "disabled" || value === false) overrides[origin] = "disabled";
  }
  return { enabled: typeof stored.enabled === "boolean" ? stored.enabled : true, overrides };
}

export function isEnabled(settings, origin) {
  const override = Object.hasOwn(settings.overrides, origin) ? settings.overrides[origin] : null;
  if (override === "enabled") return true;
  if (override === "disabled") return false;
  return settings.enabled;
}

export function withSiteEnabled(settings, origin, enabled) {
  const overrides = { ...settings.overrides };
  if (!enabled) overrides[origin] = "disabled";
  else if (!settings.enabled) overrides[origin] = "enabled";
  else delete overrides[origin];
  return overrides;
}

export function affectsSettings(changes, area) {
  return area === "local" && SETTINGS_KEYS.some((key) => Object.hasOwn(changes, key));
}

export async function loadSettings(storage) {
  return normalizeSettings(await storage.local.get(SETTINGS_KEYS));
}

export function watchSettings(storage, onSettings, onError) {
  let revision = 0;
  async function refresh() {
    const read = ++revision;
    try {
      const settings = await loadSettings(storage);
      if (read === revision) onSettings(settings);
    } catch (error) {
      if (read === revision) onError(error);
    }
  }

  storage.onChanged.addListener((changes, area) => {
    if (affectsSettings(changes, area)) void refresh();
  });
  void refresh();
  return refresh;
}
