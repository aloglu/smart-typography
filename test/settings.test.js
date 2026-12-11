import assert from "node:assert/strict";
import { test } from "node:test";
import {
  affectsSettings, getSite, isEnabled, loadSettings, normalizeSettings, watchSettings, withSiteEnabled,
} from "../src/shared/settings.js";

const site = "https://example.test";

test("defaults and per-origin overrides", () => {
  const settings = normalizeSettings({});
  assert.deepEqual(settings, { enabled: true, overrides: {} });
  assert.equal(isEnabled(settings, site), true);

  const globalOff = { enabled: false, overrides: {[site]: "enabled"} };
  assert.equal(isEnabled(globalOff, site), true);
  assert.equal(isEnabled(globalOff, "http://example.test"), false);
  assert.equal(isEnabled(globalOff, undefined), false);
  assert.equal(isEnabled({ enabled: true, overrides: {[site]: "disabled"} }, site), false);
});

test("normalizes legacy storage without overriding newer choices", async () => {
  const stored = {
    enabled: false,
    disabledOrigins: {[site]: true, "https://legacy.test": true, "https://stale.test": false},
    overrides: {
      [site]: true,
      "https://new.test": false,
      "https://invalid.test": "other",
      constructor: "enabled",
    },
  };
  const storage = { local: { get: async (keys) => {
    assert.deepEqual(keys, ["enabled", "overrides", "disabledOrigins"]);
    return stored;
  } } };
  assert.deepEqual(await loadSettings(storage), {
    enabled: false,
    overrides: { [site]: "enabled", "https://legacy.test": "disabled", "https://new.test": "disabled" },
  });
});

test("a site switch sets an exception or resumes the global setting", () => {
  const overrides = { "https://other.test": "disabled", [site]: "disabled" };
  assert.deepEqual(withSiteEnabled({ enabled: true, overrides }, site, true), {
    "https://other.test": "disabled",
  });
  assert.deepEqual(withSiteEnabled({ enabled: false, overrides }, site, true), {
    "https://other.test": "disabled", [site]: "enabled",
  });
  assert.deepEqual(withSiteEnabled({ enabled: false, overrides }, site, false), overrides);
  assert.equal(overrides[site], "disabled");
});

test("uses web origins including scheme and port", () => {
  assert.deepEqual(getSite("https://example.test:8443/path?q=1"), {
    origin: "https://example.test:8443", host: "example.test:8443",
  });
  for (const url of [undefined, "", "about:blank", "chrome://settings", "moz-extension://fake/index.html", "file:///tmp/file.txt", "https://"]) {
    assert.equal(getSite(url), null);
  }
});

test("watching settings ignores unrelated writes and older pending reads", async () => {
  const reads = [];
  const updates = [];
  let listener;
  const storage = {
    local: { get: () => new Promise((resolve) => reads.push(resolve)) },
    onChanged: { addListener: (callback) => { listener = callback; } },
  };
  const refresh = watchSettings(storage, (settings) => updates.push(settings), assert.fail);
  listener({ ignore: {} }, "local");
  listener({ enabled: {} }, "sync");
  assert.equal(reads.length, 1);
  listener({ overrides: {} }, "local");
  assert.equal(reads.length, 2);
  const completed = refresh();
  reads[2]({ enabled: false });
  await completed;
  reads[1]({ enabled: true });
  reads[0]({ enabled: true });
  await new Promise(setImmediate);
  assert.deepEqual(updates, [{ enabled: false, overrides: {} }]);
  assert.equal(affectsSettings({ disabledOrigins: {} }, "local"), true);
});
