const SHORTCUTS = [
  ["...", "…"],
  ["<=", "≤"],
  [">=", "≥"],
  ["/=", "≠"],
  ["<<", "«"],
  [">>", "»"],
  ["->", "→"],
  ["<-", "←"],
  ["--", "—"],
];

const FRACTION_GLYPHS = {
  "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾",
  "1/5": "⅕", "2/5": "⅖", "3/5": "⅗", "4/5": "⅘",
  "1/6": "⅙", "5/6": "⅚", "1/7": "⅐",
  "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞",
  "1/9": "⅑", "1/10": "⅒",
};
const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUBSCRIPTS = "₀₁₂₃₄₅₆₇₈₉";
const FRACTION_BOUNDARIES = new Set([" ", "\u00a0", ")", "]", "}", "!", "?"]);
const FRACTION_AT_END = /(?:^|[\s([{])[-−]?(0|[1-9][0-9]*)\/([1-9][0-9]*)([.,:;]?)$/u;
const EDIT_TRIGGERS = new Set(["'", '"', ...FRACTION_BOUNDARIES, ...SHORTCUTS.map(([shortcut]) => shortcut.at(-1))]);

export function isEditTrigger(text) {
  return EDIT_TRIGGERS.has(text);
}

export function getTextEdit(before, typed, collapsed) {
  if (typed === "'" || typed === '"') {
    if (collapsed && before.endsWith("\\")) return { remove: "\\", insert: typed };
    const opens = before === "" || /[\s([{“‘-]$/u.test(before);
    if (typed === "'") return { remove: "", insert: opens ? "‘" : "’" };
    const insideDoubleQuotes = (before.match(/[“”]/g)?.length ?? 0) % 2 !== 0;
    return { remove: "", insert: opens && !insideDoubleQuotes ? "“" : "”" };
  }

  if (!collapsed) return null;
  for (const [shortcut, replacement] of SHORTCUTS) {
    if (typed !== shortcut.at(-1)) continue;
    const prefix = shortcut.slice(0, -1);
    if (before.endsWith(prefix)) return { remove: prefix, insert: replacement };
  }

  if (!FRACTION_BOUNDARIES.has(typed)) return null;
  const fraction = before.match(FRACTION_AT_END);
  if (!fraction) return null;
  const [, numerator, denominator, punctuation] = fraction;
  const key = `${numerator}/${denominator}`;
  const replacement = FRACTION_GLYPHS[key] ??
    `${numerator.replace(/[0-9]/g, (digit) => SUPERSCRIPTS[digit])}⁄${denominator.replace(/[0-9]/g, (digit) => SUBSCRIPTS[digit])}`;
  return { remove: key + punctuation, insert: replacement + punctuation + typed };
}
