# UIGrab — Copy Any Website UI

Lightweight Manifest V3 browser extension for **Firefox**, **Chrome**, **Edge**, and **Brave**: hover over any live webpage element to inspect and copy clean standalone **HTML + CSS**, **Tailwind utilities**, **design tokens**, **inline SVGs**, and structured **AI coding specs** — 100% locally with zero servers or subscriptions.

**[Install for Firefox (AMO)](https://addons.mozilla.org/addon/uigrab/)** · **[All Releases](https://github.com/DekrovDev/uigrab/releases/latest)** · **Links:** https://links.dekrov.com

![UIGrab Inspector Preview](assets/store/screenshot-1-1280x800.png)

## Features

- **Zero-clutter hover inspector (`Alt+G` or toolbar click, `Esc` to close):**
  - Activates strictly on-demand via `activeTab` + `scripting` (no background spying or `<all_urls>` host permissions).
  - Step cleanly up or down the DOM tree (`↑` / `↓` or `Alt + Mouse Wheel`) between buttons, cards, and full sections.
- **Isolated live preview inside Shadow DOM:**
  - Switch preview backdrop (`Auto` smartly detects light/dark ink, plus `Dark`, `Light`, `Grid`), toggle `Fit` / `1:1` scaling for large cards, resize vertically via the splitter, or expand (`⤢`) the inspector panel.
- **4 instant export views:**
  - **HTML + CSS** — clean self-contained markup and scoped CSS rules, including `:hover`/`:focus` pseudo-states, resolved `--css-variables`, `@font-face` / Google Fonts links, and `@keyframes` animations with browser-default noise stripped out.
  - **Tailwind** — local deterministic style-to-Tailwind utility translator.
  - **AI Spec** — compact Markdown spec with layout dimensions, palette, typography, keyframes, and markup ready for AI coding assistants.
  - **Tokens & SVG** — clickable color swatches (copy Hex), font/radius chips, and 1-click Copy or `.svg` download for inline vector icons.

## Install

- **Firefox (1-click install):** **[Install from Firefox Add-ons (AMO)](https://addons.mozilla.org/addon/uigrab/)** *(direct `.zip` builds are also available in [Releases](https://github.com/DekrovDev/uigrab/releases))*
- **Chrome / Edge / Brave:** download `uigrab-chrome-v0.1.0.zip` from [Releases](https://github.com/DekrovDev/uigrab/releases), unpack it, enable **Developer mode** in `chrome://extensions`, and click **Load unpacked**.

## Install Locally (Development / Testing)

1. Build clean browser bundles:
   ```powershell
   node scripts/build.mjs
   ```
2. **Firefox:** open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on...** → pick `dist/firefox/manifest.json` (or `dist/uigrab-firefox-v0.1.0.zip`).
3. **Chrome / Edge / Brave:** open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → pick `dist/chrome/`.

## Verify & Test

```powershell
# Build both bundles and run all automated tests
npm.cmd run verify
```

## Privacy

UIGrab processes everything locally inside the active browser tab on explicit click/shortcut trigger. Zero analytics, zero external servers, zero telemetry. See [PRIVACY.md](PRIVACY.md).

## License

MIT
