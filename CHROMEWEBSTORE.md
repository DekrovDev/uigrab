# Browser Store Listing — UIGrab

> Last Updated: 2026-12-05

## Store Listing

**Extension Name** [REQUIRED]
UIGrab — Copy Any Website UI

**Short Description** [REQUIRED]
Inspect and copy any webpage UI element as standalone HTML, CSS, Tailwind, animations, SVGs, or AI specs locally.

**Detailed Description** [REQUIRED]
UIGrab lets designers and web developers grab any component from a live webpage with one click — completely offline and without opening heavy developer panels.

FEATURES
• Instant Hover Inspector — Move across any page to preview element dimensions, fonts, and colors in real time.
• Tree Stepping — Use ArrowUp / ArrowDown or Alt + Mouse Wheel to move smoothly between buttons, cards, and outer containers.
• Standalone HTML + CSS — Copy clean self-contained markup alongside its styles, hover states, fonts, custom variables, and animations.
• Local Tailwind Converter — Convert inspected element styles into ready-to-paste Tailwind utility classes.
• Design Tokens & SVG Saver — Copy palette colors in one click or download embedded SVG icons directly.
• AI Spec Export — Generate a structured Markdown component summary ready for coding assistants.
• Isolated Live Preview — Check the extracted element against Auto, Dark, Light, or Grid backgrounds.

HOW TO USE
1. Click the UIGrab icon in your browser toolbar (or press Alt+G).
2. Hover over any button, card, or section on the page.
3. Click an element to open the inspector panel, preview it, and copy HTML+CSS, Tailwind, AI Spec, or SVG assets.

PRIVACY
UIGrab runs 100% locally inside your browser and only activates on the current tab when you click it. No telemetry, no accounts, and zero data leaves your device.

PERMISSIONS
• Access active tab on click — Reads styles and structure only of the page you actively choose to inspect after clicking the UIGrab icon or pressing Alt+G.
• Run inspector panel on active tab — Displays the interactive selection outline and floating copy panel on the page.
• Local storage — Saves your preferred export format and preview theme locally on your device.

SUPPORT
Questions or bug reports: dekrov.dev@gmail.com · https://links.dekrov.com

Version 0.1.0 — Initial release with HTML+CSS, Tailwind, AI Spec, SVG/token extraction, live isolated preview, and Firefox/Chrome Manifest V3 builds.

**Category** [REQUIRED]
Developer Tools (Firefox AMO category: Web Development)

**Single Purpose** [REQUIRED]
Inspects a user-selected element on the active webpage and exports its standalone markup, styles, tokens, and SVG assets locally.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `src/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `assets/store/screenshot-1-1280x800.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `assets/store/promo-440x280.png` |

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Grants temporary read access solely to the currently focused tab when the user explicitly clicks the UIGrab toolbar button or presses Alt+G so the extension can read the selected element's structure and styles without requesting broad host permissions. |
| `scripting` | permissions | Injects the on-demand visual hover highlighter and floating export panel onto the active tab only after explicit user activation. |
| `storage` | permissions | Stores user preferences (default export tab, preview backdrop theme, font/animation extraction toggles) locally on the user's device. |

## Privacy & Data Use

**Does the extension collect user data?** No

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

**Firefox AMO Data Collection Declaration (`browser_specific_settings.gecko.data_collection_permissions`)**:
`required: ["none"]`

## Developer Info

**Publisher Name**: Dekrov
**Contact Email**: dekrov.dev@gmail.com
**Homepage URL**: https://links.dekrov.com
**Privacy Policy URL**: https://github.com/DekrovDev/uigrab/blob/main/PRIVACY.md

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 0.1.0 | 2026-12-05 | Initial Chrome, Edge, and Firefox MV3 release | Draft |
