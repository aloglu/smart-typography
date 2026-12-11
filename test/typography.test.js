import assert from "node:assert/strict";
import { test } from "node:test";
import { getTextEdit } from "../src/shared/typography.js";

function type(text) {
  let result = "";
  for (const typed of text) {
    const edit = getTextEdit(result, typed, true);
    result = edit ? result.slice(0, result.length - edit.remove.length) + edit.insert : result + typed;
  }
  return result;
}

test("quotes, apostrophes, nesting and escape are preserved", () => {
  assert.equal(type(`"It's 'quoted' text."`), "“It’s ‘quoted’ text.”");
  assert.equal(type(`\\' \\"`), `' "`);
  assert.equal(type("('text')"), "(‘text’)");
  assert.deepEqual(getTextEdit("", "'", false), { remove: "", insert: "‘" });
});

test("all documented punctuation shortcuts still work", () => {
  assert.equal(type("... -- <- -> <= >= /= << >>"), "… — ← → ≤ ≥ ≠ « »");
});

test("fractions wait for the full denominator and preserve the delimiter", () => {
  assert.equal(type("11/16"), "11/16");
  assert.equal(type("1/10 "), "⅒ ");
  assert.equal(type("11/16 "), "¹¹⁄₁₆ ");
  assert.equal(type("123/4567."), "123/4567.");
  assert.equal(type("123/4567. "), "¹²³⁄₄₅₆₇. ");
  assert.equal(type("2 3/8, (11/16) and -3/4!"), "2 ⅜, (¹¹⁄₁₆) and -¾!");
});

test("avoids dates, paths, decimal values and invalid denominators", () => {
  const text = "2026/12/11 12/11/2026 10/2013/5 https://example.test/1/2 /1/2 1/2.5 1/2,5 1/2:5 1/0 1/02 01/2 ";
  assert.equal(type(text), text);
  assert.equal(getTextEdit("11/16", " ", false), null);
  assert.equal(getTextEdit("..", ".", false), null);
});
