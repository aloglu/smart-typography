# <img src="icons/icon-32.png" alt="" width="22" height="22"> Smart Typography

Smart Typography is a Firefox and Chromium extension that converts punctuation as you type in text fields, search fields, and editable page regions. Use the toolbar popup to change the global setting or override it for the current site.

## Install

Download the latest release from [GitHub Releases](https://github.com/aloglu/smart-typography/releases/latest).

- **Desktop Firefox 140+** — [smart-typography.xpi](https://github.com/aloglu/smart-typography/releases/latest/download/smart-typography.xpi)
- **Chrome or Chromium 116+** — [smart-typography.crx](https://github.com/aloglu/smart-typography/releases/latest/download/smart-typography.crx). Open `chrome://extensions`, enable **Developer mode**, and drag the downloaded file onto the page.

> [!WARNING]
> `smart-typography.crx` is self-signed. Standard Chrome on Windows and macOS blocks local CRX installation. If Chrome blocks it, [build the extension](#build-and-test) and use **Load unpacked** with `dist/chrome/` in Developer mode.

## Features
- Replaces straight quotation marks with smart single (`‘ ’`) and double (`“ ”`) quotes in real time, including nested contexts.
- Converts common punctuation shortcuts into typographically correct characters without touching existing text.
- Converts typed fractions (e.g., `3/4`, `11/16`) to single characters or to superscript and subscript digits.
- Provides a popup UI with global and per-site switches plus live status labels for the active tab.
- Offers an escape hatch: prefix a quote with `\` to insert the literal straight character.
- Shows the current tab's status in the toolbar tooltip.

## Automatic replacements

| Typed sequence | Replacement | Notes |
| --- | --- | --- |
| `'` | `‘` or `’` | Chooses opening/closing form based on context. |
| `"` | `“` or `”` | Tracks nested double quotes to decide when to close. |
| `...` | `…` | Ellipsis, inserted after you finish typing the dots. |
| `--` | `—` | Em dash. |
| `<-` | `←` | Left arrow. |
| `->` | `→` | Right arrow. |
| `<=` | `≤` | Less-than or equal. |
| `>=` | `≥` | Greater-than or equal. |
| `/=` | `≠` | Not equal. |
| `<<` | `«` | Left angle quotes / guillemets. |
| `>>` | `»` | Right angle quotes / guillemets. |

## Fraction support

Type the full fraction, then a space or closing mark such as `)` or `!`. For a comma or period, type a space after the mark. The extension leaves the delimiter in place and keeps three-part dates such as `2026/12/11` as typed. A standalone fraction and a two-part date such as `3/4` use the same format, so use the site switch where you regularly type short dates.

- Built-in glyphs: `1/2 → ½`, `1/3 → ⅓`, `2/3 → ⅔`, `1/4 → ¼`, `3/4 → ¾`, `1/5 → ⅕`, `2/5 → ⅖`, `3/5 → ⅗`, `4/5 → ⅘`, `1/6 → ⅙`, `5/6 → ⅚`, `1/7 → ⅐`, `1/8 → ⅛`, `3/8 → ⅜`, `5/8 → ⅝`, `7/8 → ⅞`, `1/9 → ⅑`, `1/10 → ⅒`.
- Other fractions with a nonzero denominator use superscript and subscript digits, such as `11/16 → ¹¹⁄₁₆`.

## Usage

### Popup controls
- **Enable globally** sets the default for all sites.
- **Current site** applies to the current scheme, hostname, and port. The switch is unavailable on pages that block the extension.
- Settings are stored in the current browser profile. Firefox and Chromium each keep their own settings.

### Build and test

Use Node.js 20 or later and Yarn. With Corepack, run:

```sh
corepack yarn install --frozen-lockfile
corepack yarn test
corepack yarn build
corepack yarn package
```

The build writes unpacked extensions for both browsers.

- **Firefox.** Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist/firefox/manifest.json`. Firefox removes the temporary add-on when it restarts.
- **Chrome or Chromium.** Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select `dist/chrome/`.

Packaging also writes ZIP files for both targets. Submit the Firefox ZIP to Mozilla for signing to produce an XPI for regular installation.

## License

Released under the [MIT License](https://github.com/aloglu/smart-typography/blob/main/LICENSE). Builds include Mozilla's [webextension-polyfill 0.12.0](https://github.com/mozilla/webextension-polyfill/tree/0.12.0), which uses the Mozilla Public License 2.0.
