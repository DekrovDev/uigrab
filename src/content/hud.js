/**
 * UIGrab Shadow DOM visual inspector overlay & floating extraction drawer.
 * Styled in the Links_Dekrov monochrome obsidian + metallic hairline aesthetic.
 */
(function initUIGrabHUD(globalScope) {
  'use strict';

  const HUD_VERSION = 3;
  if (globalScope.__UIGRAB_HUD__?.version === HUD_VERSION) return;
  if (globalScope.__UIGRAB_HUD__?.destroy) {
    try {
      globalScope.__UIGRAB_HUD__.destroy();
    } catch {
      // Ignore stale cleanup error from prior reload.
    }
  }
  document.querySelectorAll('#uigrab-root, [data-uigrab]').forEach((node) => node.remove());

  const DEFAULTS = {
    defaultTab: 'html',
    previewTheme: 'source',
    includeAnimations: true,
    includeFonts: true,
    includeTokens: true,
    autoCopyOnPick: false
  };

  const HUD_CSS = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      pointer-events: none;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      color-scheme: dark;
      --ug-bg: #090909;
      --ug-surface: linear-gradient(125deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.02));
      --ug-fg: #f0f0ef;
      --ug-muted: #858585;
      --ug-hairline: rgba(255, 255, 255, 0.13);
      --ug-hairline-strong: rgba(255, 255, 255, 0.28);
      --ug-ease: cubic-bezier(0.22, 1, 0.36, 1);
    }

    * {
      box-sizing: border-box;
    }

    /* Zero-lag GPU-composited hover bounding box (no CSS transition or blur readback on 60fps move) */
    .ug-box {
      position: fixed;
      top: 0;
      left: 0;
      pointer-events: none;
      border: 1.5px solid rgba(240, 240, 239, 0.92);
      background: rgba(255, 255, 255, 0.055);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.72), inset 0 0 0 1px rgba(255, 255, 255, 0.14);
      display: none;
      will-change: transform;
    }

    .ug-box.locked {
      border-color: #ffffff;
      background: rgba(255, 255, 255, 0.035);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.85), 0 0 18px rgba(255, 255, 255, 0.12);
    }

    /* High-FPS opaque-obsidian pill tooltip without expensive per-frame backdrop-filter */
    .ug-tip {
      position: fixed;
      top: 0;
      left: 0;
      pointer-events: none;
      display: none;
      align-items: center;
      gap: 8px;
      max-width: 410px;
      padding: 6px 10px;
      border-radius: 10px;
      background: #101012;
      background-image: linear-gradient(125deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.015));
      border: 1px solid rgba(255, 255, 255, 0.16);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 10px 26px rgba(0, 0, 0, 0.7);
      color: var(--ug-fg);
      font-size: 12px;
      line-height: 1.25;
      will-change: transform;
    }

    .ug-tip-tag {
      font-family: ui-monospace, Consolas, monospace;
      font-weight: 600;
      color: #ffffff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 175px;
    }

    .ug-tip-dim {
      color: #b8b8b8;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .ug-tip-swatches {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .ug-dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      flex: none;
    }

    .ug-tip-hint {
      color: var(--ug-muted);
      font-size: 11px;
      white-space: nowrap;
    }

    /* Links_Dekrov obsidian drawer */
    .ug-drawer {
      position: fixed;
      top: 16px;
      right: 16px;
      width: min(490px, calc(100vw - 24px));
      max-height: calc(100vh - 32px);
      display: none;
      flex-direction: column;
      pointer-events: auto;
      border-radius: 14px;
      background: var(--ug-bg);
      background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.045) 0%, rgba(255, 255, 255, 0.012) 45%, transparent 100%);
      border: 1px solid var(--ug-hairline);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.14),
        inset 0 -1px 0 rgba(0, 0, 0, 0.8),
        0 24px 60px rgba(0, 0, 0, 0.78),
        0 0 42px rgba(255, 255, 255, 0.035);
      color: var(--ug-fg);
      overflow: hidden;
    }

    .ug-drawer.expanded {
      width: min(740px, calc(100vw - 24px));
    }

    .ug-drawer.open {
      display: flex;
      animation: ugReveal 160ms var(--ug-ease);
    }

    @media (prefers-reduced-motion: reduce) {
      .ug-drawer.open {
        animation: none;
      }
    }

    @keyframes ugReveal {
      from { opacity: 0; transform: translateY(6px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .ug-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 12px;
      background: linear-gradient(110deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.015));
      border-bottom: 1px solid var(--ug-hairline);
      cursor: grab;
      user-select: none;
    }

    .ug-head:active {
      cursor: grabbing;
    }

    .ug-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }

    .ug-logo {
      width: 22px;
      height: 22px;
      border-radius: 26%;
      background: radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.14), #0c0c0e 72%);
      border: 1px solid rgba(255, 255, 255, 0.24);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 4px 12px rgba(0, 0, 0, 0.5);
      color: #f0f0ef;
      font-weight: 700;
      font-size: 11px;
      letter-spacing: -0.02em;
      display: grid;
      place-items: center;
      flex: none;
    }

    .ug-title {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 12px;
      font-weight: 500;
      color: #f0f0ef;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ug-head-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex: none;
    }

    button {
      font: inherit;
      color: inherit;
      background: transparent;
      border: 0;
      padding: 0;
      cursor: pointer;
    }

    .ug-icon-btn {
      min-inline-size: 26px;
      min-block-size: 26px;
      padding: 0 7px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.11);
      background: linear-gradient(125deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.02));
      color: #d6d6d6;
      font-size: 11.5px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      transition: background 180ms var(--ug-ease), border-color 180ms var(--ug-ease), transform 180ms var(--ug-ease);
    }

    @media (hover: hover) {
      .ug-icon-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: var(--ug-hairline-strong);
        color: #ffffff;
        transform: translateY(-1px);
      }
    }

    .ug-icon-btn:focus-visible,
    .ug-tab:focus-visible,
    .ug-copy-btn:focus-visible,
    .ug-swatch:focus-visible,
    .ug-theme-btn:focus-visible {
      outline: 2px solid #f0f0ef;
      outline-offset: 2px;
    }

    .ug-preview-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      background: rgba(255, 255, 255, 0.018);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex: none;
    }

    .ug-preview-left {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .ug-preview-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--ug-muted);
    }

    .ug-preview-wrap {
      position: relative;
      height: 220px;
      min-height: 110px;
      max-height: 56vh;
      border-bottom: 1px solid var(--ug-hairline);
      background: #090909;
      flex: none;
    }

    .ug-drawer.expanded .ug-preview-wrap {
      height: 340px;
    }

    .ug-preview-frame {
      width: 100%;
      height: 100%;
      border: 0;
      display: block;
    }

    .ug-splitter {
      height: 7px;
      cursor: ns-resize;
      background: rgba(255, 255, 255, 0.015);
      border-bottom: 1px solid var(--ug-hairline);
      display: grid;
      place-items: center;
      flex: none;
      touch-action: none;
    }

    .ug-splitter::after {
      content: "";
      width: 34px;
      height: 2px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
      transition: background 150ms ease;
    }

    .ug-splitter:hover::after {
      background: rgba(255, 255, 255, 0.45);
    }

    .ug-theme-bar {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.025);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .ug-theme-btn {
      min-inline-size: 24px;
      min-block-size: 22px;
      padding: 2px 7px;
      border-radius: 6px;
      font-size: 10.5px;
      color: var(--ug-muted);
      border: 1px solid transparent;
      transition: color 150ms ease, background 150ms ease, border-color 150ms ease;
    }

    .ug-theme-btn:hover {
      color: var(--ug-fg);
    }

    .ug-theme-btn[aria-pressed="true"] {
      background: rgba(255, 255, 255, 0.13);
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.24);
    }

    .ug-tabs {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 8px 10px;
      border-bottom: 1px solid var(--ug-hairline);
      background: rgba(255, 255, 255, 0.015);
      flex: none;
    }

    .ug-tab {
      min-block-size: 28px;
      padding: 4px 10px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 500;
      color: var(--ug-muted);
      border: 1px solid transparent;
      transition: color 160ms var(--ug-ease), background 160ms var(--ug-ease), border-color 160ms var(--ug-ease);
    }

    .ug-tab:hover {
      color: var(--ug-fg);
    }

    .ug-tab[aria-pressed="true"] {
      background: linear-gradient(110deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.04));
      color: #ffffff;
      border-color: rgba(255, 255, 255, 0.22);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    }

    .ug-body {
      position: relative;
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 120px;
      max-height: 300px;
      overflow: hidden;
      background: #0b0b0d;
    }

    .ug-code-wrap {
      position: relative;
      flex: 1;
      overflow: auto;
      padding: 12px;
      margin: 0;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
    }

    .ug-code {
      margin: 0;
      font-family: ui-monospace, Consolas, monospace;
      font-size: 11.5px;
      line-height: 1.5;
      color: #d8d8d6;
      white-space: pre;
      tab-size: 2;
    }

    .ug-tokens-pane {
      flex: 1;
      overflow: auto;
      padding: 12px;
      display: none;
      flex-direction: column;
      gap: 12px;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.2) transparent;
    }

    .ug-tokens-pane.visible {
      display: flex;
    }

    .ug-sec-label {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: var(--ug-muted);
      margin-bottom: 6px;
    }

    .ug-swatch-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .ug-swatch {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 26px;
      padding: 3px 8px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: var(--ug-surface);
      font-family: ui-monospace, Consolas, monospace;
      font-size: 11px;
      color: var(--ug-fg);
      transition: border-color 160ms var(--ug-ease), transform 160ms var(--ug-ease);
    }

    .ug-swatch:hover {
      border-color: var(--ug-hairline-strong);
      transform: translateY(-1px);
    }

    .ug-chip {
      display: inline-flex;
      align-items: center;
      padding: 3px 8px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.035);
      font-size: 11.5px;
      color: #d6d6d6;
    }

    .ug-svg-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.11);
      background: var(--ug-surface);
      font-size: 11.5px;
    }

    .ug-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 12px;
      border-top: 1px solid var(--ug-hairline);
      background: linear-gradient(110deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.01));
      flex: none;
    }

    .ug-status {
      font-size: 11.5px;
      color: var(--ug-muted);
      min-height: 16px;
    }

    .ug-status.ok {
      color: #f0f0ef;
    }

    .ug-status.err {
      color: #f87171;
    }

    .ug-copy-btn {
      min-inline-size: 102px;
      min-block-size: 30px;
      padding: 5px 14px;
      border-radius: 9999px;
      background: linear-gradient(135deg, #ffffff 0%, #d4d7de 100%);
      border: 1px solid rgba(255, 255, 255, 0.45);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45), 0 0 18px rgba(255, 255, 255, 0.08);
      color: #090909;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: -0.01em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: transform 180ms var(--ug-ease), filter 180ms ease;
    }

    .ug-copy-btn:hover {
      filter: brightness(1.04);
      transform: translateY(-1px);
    }

    .ug-copy-btn:active {
      transform: translateY(0) scale(0.985);
    }

    .ug-copy-btn[data-copied] {
      background: #f0f0ef;
    }

    .ug-copy-btn[data-failed] {
      background: #f87171;
      border-color: #fca5a5;
      color: #180808;
    }

    @media (forced-colors: active) {
      .ug-drawer, .ug-tip, .ug-icon-btn, .ug-tab, .ug-copy-btn {
        border: 1px solid ButtonText;
      }
      .ug-tab[aria-pressed="true"] {
        outline: 2px solid Highlight;
      }
    }
  `;

  function legacyCopy(text) {
    const prevFocus = document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(ta);
    ta.select();
    try {
      return document.execCommand('copy');
    } finally {
      ta.remove();
      prevFocus?.focus?.({ preventScroll: true });
    }
  }

  async function writeClipboard(text) {
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return legacyCopy(text);
    }
  }

  const template = document.createElement('template');
  template.innerHTML = `
    <div class="ug-box" id="ug-box"></div>
    <div class="ug-tip" id="ug-tip">
      <span class="ug-tip-tag" id="ug-tip-tag"></span>
      <span class="ug-tip-dim" id="ug-tip-dim"></span>
      <span class="ug-tip-swatches" id="ug-tip-swatches"></span>
      <span class="ug-tip-hint">Click · ↑↓ · Esc</span>
    </div>
    <section class="ug-drawer" id="ug-drawer" role="dialog" aria-label="UIGrab Component Inspector">
      <header class="ug-head" id="ug-drag-handle">
        <div class="ug-brand">
          <span class="ug-logo" aria-hidden="true">UG</span>
          <span class="ug-title" id="ug-title">Select an element</span>
        </div>
        <div class="ug-head-actions">
          <button type="button" class="ug-icon-btn" id="ug-parent" aria-label="Select parent element" title="Parent (ArrowUp)">↑</button>
          <button type="button" class="ug-icon-btn" id="ug-child" aria-label="Select child element" title="Child (ArrowDown)">↓</button>
          <button type="button" class="ug-icon-btn" id="ug-repick" aria-label="Pick another element" title="Pick another">Pick</button>
          <button type="button" class="ug-icon-btn" id="ug-options" aria-label="Extension settings" title="Settings">⚙</button>
          <button type="button" class="ug-icon-btn" id="ug-close" aria-label="Close UIGrab" title="Close (Esc)">✕</button>
        </div>
      </header>
      <div class="ug-preview-bar">
        <div class="ug-preview-left">
          <span class="ug-preview-label">Preview</span>
          <button type="button" class="ug-theme-btn" id="ug-fit" aria-pressed="true" title="Toggle auto-fit scaling vs 1:1 pixels">Fit</button>
          <button type="button" class="ug-theme-btn" id="ug-expand" aria-pressed="false" title="Expand inspector width and preview">⤢</button>
        </div>
        <div class="ug-theme-bar" role="group" aria-label="Preview backdrop">
          <button type="button" class="ug-theme-btn" data-theme="source" aria-pressed="true">Auto</button>
          <button type="button" class="ug-theme-btn" data-theme="dark" aria-pressed="false">Dark</button>
          <button type="button" class="ug-theme-btn" data-theme="light" aria-pressed="false">Light</button>
          <button type="button" class="ug-theme-btn" data-theme="checker" aria-pressed="false">Grid</button>
        </div>
      </div>
      <div class="ug-preview-wrap" id="ug-preview-wrap">
        <iframe class="ug-preview-frame" id="ug-preview" sandbox="" title="Isolated component preview"></iframe>
      </div>
      <div class="ug-splitter" id="ug-splitter" role="separator" aria-orientation="horizontal" title="Drag to resize preview"></div>
      <div class="ug-tabs" role="toolbar" aria-label="Export format">
        <button type="button" class="ug-tab" data-tab="html" aria-pressed="true">HTML + CSS</button>
        <button type="button" class="ug-tab" data-tab="tailwind" aria-pressed="false">Tailwind</button>
        <button type="button" class="ug-tab" data-tab="ai" aria-pressed="false">AI Spec</button>
        <button type="button" class="ug-tab" data-tab="tokens" aria-pressed="false">Tokens &amp; SVG</button>
      </div>
      <div class="ug-body">
        <pre class="ug-code-wrap" id="ug-code-wrap"><code class="ug-code" id="ug-code"></code></pre>
        <div class="ug-tokens-pane" id="ug-tokens-pane"></div>
      </div>
      <footer class="ug-foot">
        <span class="ug-status" id="ug-status" role="status" aria-live="polite"></span>
        <button type="button" class="ug-copy-btn" id="ug-copy" aria-label="Copy selected UI output">Copy Code</button>
      </footer>
    </section>
  `;

  const state = {
    active: false,
    locked: false,
    hoveredEl: null,
    selectedEl: null,
    extracted: null,
    activeTab: 'html',
    previewTheme: 'source',
    previewFit: true,
    expanded: false,
    settings: { ...DEFAULTS },
    host: null,
    shadow: null,
    els: null,
    moveRaf: 0,
    scrollRaf: 0,
    lastPointer: null,
    statusTimer: null,
    lastAnnouncement: ''
  };

  function ensureHost() {
    if (state.host && state.host.isConnected) return;
    document.querySelectorAll('#uigrab-root, [data-uigrab]').forEach((node) => node.remove());
    const host = document.createElement('div');
    host.id = 'uigrab-root';
    host.setAttribute('data-uigrab', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(HUD_CSS);
    shadow.adoptedStyleSheets = [sheet];
    shadow.append(template.content.cloneNode(true));
    document.documentElement.append(host);

    state.host = host;
    state.shadow = shadow;
    state.els = {
      box: shadow.getElementById('ug-box'),
      tip: shadow.getElementById('ug-tip'),
      tipTag: shadow.getElementById('ug-tip-tag'),
      tipDim: shadow.getElementById('ug-tip-dim'),
      tipSwatches: shadow.getElementById('ug-tip-swatches'),
      drawer: shadow.getElementById('ug-drawer'),
      dragHandle: shadow.getElementById('ug-drag-handle'),
      title: shadow.getElementById('ug-title'),
      btnParent: shadow.getElementById('ug-parent'),
      btnChild: shadow.getElementById('ug-child'),
      btnRepick: shadow.getElementById('ug-repick'),
      btnOptions: shadow.getElementById('ug-options'),
      btnClose: shadow.getElementById('ug-close'),
      previewWrap: shadow.getElementById('ug-preview-wrap'),
      preview: shadow.getElementById('ug-preview'),
      splitter: shadow.getElementById('ug-splitter'),
      btnFit: shadow.getElementById('ug-fit'),
      btnExpand: shadow.getElementById('ug-expand'),
      themeBtns: Array.from(shadow.querySelectorAll('.ug-theme-bar .ug-theme-btn')),
      tabBar: shadow.querySelector('.ug-tabs'),
      tabBtns: Array.from(shadow.querySelectorAll('.ug-tab')),
      codeWrap: shadow.getElementById('ug-code-wrap'),
      code: shadow.getElementById('ug-code'),
      tokensPane: shadow.getElementById('ug-tokens-pane'),
      status: shadow.getElementById('ug-status'),
      btnCopy: shadow.getElementById('ug-copy')
    };

    bindDrawerEvents();
  }

  function announce(text, kind = '') {
    if (!state.els) return;
    const { status, btnCopy } = state.els;
    clearTimeout(state.statusTimer);
    let msg = text;
    if (msg === state.lastAnnouncement) msg += '\u00A0';
    state.lastAnnouncement = msg;
    status.className = `ug-status ${kind}`.trim();
    status.textContent = msg;
    btnCopy.removeAttribute('data-copied');
    btnCopy.removeAttribute('data-failed');
    if (kind === 'ok') btnCopy.setAttribute('data-copied', '');
    if (kind === 'err') btnCopy.setAttribute('data-failed', '');

    state.statusTimer = setTimeout(() => {
      if (!state.els) return;
      state.els.status.textContent = '';
      state.els.status.className = 'ug-status';
      state.els.btnCopy.removeAttribute('data-copied');
      state.els.btnCopy.removeAttribute('data-failed');
    }, 2000);
  }

  function updateBox(el) {
    if (!state.els) return;
    const { box, tip, tipTag, tipDim, tipSwatches } = state.els;
    if (!el || !el.isConnected) {
      box.style.display = 'none';
      tip.style.display = 'none';
      return;
    }

    // Batch all DOM/style reads before any style mutations to avoid layout thrashing
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      box.style.display = 'none';
      tip.style.display = 'none';
      return;
    }

    const cs = getComputedStyle(el);
    const radius = cs.borderRadius || '0px';
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let summary = null;
    if (!state.locked) {
      summary = globalScope.__UIGRAB_EXTRACTOR__.summarizeElement(el, document);
    }

    // Apply all writes cleanly
    box.style.display = 'block';
    box.classList.toggle('locked', state.locked);
    box.style.transform = `translate3d(${Math.round(rect.left)}px, ${Math.round(rect.top)}px, 0)`;
    box.style.width = `${Math.round(rect.width)}px`;
    box.style.height = `${Math.round(rect.height)}px`;
    box.style.borderRadius = radius;

    if (state.locked || !summary) {
      tip.style.display = 'none';
      return;
    }

    tipTag.textContent = summary.label;
    tipDim.textContent = `${summary.width}×${summary.height}${summary.font ? ` · ${summary.font}` : ''}`;
    tipSwatches.replaceChildren(
      ...summary.colors.slice(0, 3).map((hex) => {
        const dot = document.createElement('span');
        dot.className = 'ug-dot';
        dot.style.backgroundColor = hex;
        return dot;
      })
    );

    tip.style.display = 'inline-flex';
    const estW = 340;
    const estH = 30;
    const x = Math.max(8, Math.min(rect.left, vw - estW - 8));
    const y = rect.top > estH + 10 ? rect.top - estH - 6 : Math.min(vh - estH - 8, rect.bottom + 6);
    tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  }

  function getActiveCopyText() {
    if (!state.extracted) return '';
    if (state.activeTab === 'html') return state.extracted.standaloneHtmlCss;
    if (state.activeTab === 'tailwind') return state.extracted.tailwindHtml;
    if (state.activeTab === 'ai') return state.extracted.aiSpec;
    const t = state.extracted.tokens;
    return JSON.stringify({ colors: t.colors.map((c) => c.hex), fonts: t.fonts, radii: t.radii, shadows: t.shadows, animations: t.animations, svgs: state.extracted.svgs.length }, null, 2);
  }

  function renderTokensPane() {
    const pane = state.els.tokensPane;
    pane.replaceChildren();
    if (!state.extracted) return;

    const { tokens, svgs } = state.extracted;

    const colorSec = document.createElement('div');
    const colorLbl = document.createElement('div');
    colorLbl.className = 'ug-sec-label';
    colorLbl.textContent = `Colors (${tokens.colors.length})`;
    const colorGrid = document.createElement('div');
    colorGrid.className = 'ug-swatch-grid';
    for (const c of tokens.colors) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ug-swatch';
      btn.setAttribute('aria-label', `Copy color ${c.hex}`);
      const dot = document.createElement('span');
      dot.className = 'ug-dot';
      dot.style.backgroundColor = c.hex;
      const txt = document.createElement('span');
      txt.textContent = c.hex;
      btn.append(dot, txt);
      btn.addEventListener('click', async () => {
        const ok = await writeClipboard(c.hex);
        announce(ok ? `Copied ${c.hex}` : 'Copy failed', ok ? 'ok' : 'err');
      });
      colorGrid.append(btn);
    }
    if (tokens.colors.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'ug-chip';
      empty.textContent = 'No explicit colors';
      colorGrid.append(empty);
    }
    colorSec.append(colorLbl, colorGrid);
    pane.append(colorSec);

    const typSec = document.createElement('div');
    const typLbl = document.createElement('div');
    typLbl.className = 'ug-sec-label';
    typLbl.textContent = 'Fonts & Tokens';
    const typWrap = document.createElement('div');
    typWrap.className = 'ug-swatch-grid';
    const tokenChips = [
      ...tokens.fonts.map((f) => `Font: ${f}`),
      ...tokens.radii.map((r) => `Radius: ${r}`),
      ...tokens.animations.map((a) => `@keyframes: ${a}`)
    ];
    for (const label of tokenChips) {
      const chip = document.createElement('span');
      chip.className = 'ug-chip';
      chip.textContent = label;
      typWrap.append(chip);
    }
    if (tokenChips.length === 0) {
      const chip = document.createElement('span');
      chip.className = 'ug-chip';
      chip.textContent = 'System defaults';
      typWrap.append(chip);
    }
    typSec.append(typLbl, typWrap);
    pane.append(typSec);

    if (svgs.length > 0) {
      const svgSec = document.createElement('div');
      const svgLbl = document.createElement('div');
      svgLbl.className = 'ug-sec-label';
      svgLbl.textContent = `Inline SVGs (${svgs.length})`;
      svgSec.append(svgLbl);

      svgs.forEach((svgText, idx) => {
        const row = document.createElement('div');
        row.className = 'ug-svg-row';
        const name = document.createElement('span');
        name.textContent = `icon-${idx + 1}.svg (${svgText.length} chars)`;
        const actions = document.createElement('div');
        actions.className = 'ug-head-actions';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'ug-icon-btn';
        copyBtn.textContent = 'Copy';
        copyBtn.addEventListener('click', async () => {
          const ok = await writeClipboard(svgText);
          announce(ok ? `Copied SVG #${idx + 1}` : 'Copy failed', ok ? 'ok' : 'err');
        });

        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'ug-icon-btn';
        dlBtn.textContent = 'Save';
        dlBtn.addEventListener('click', () => {
          const blob = new Blob([svgText], { type: 'image/svg+xml' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `uigrab-icon-${idx + 1}.svg`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          announce(`Saved icon-${idx + 1}.svg`, 'ok');
        });

        actions.append(copyBtn, dlBtn);
        row.append(name, actions);
        svgSec.append(row);
      });
      pane.append(svgSec);
    }
  }

  let lastPreviewKey = '';
  function computePreviewScale(meta) {
    if (!state.previewFit || !meta || meta.width <= 0 || meta.height <= 0) return 1;
    const boxW = Math.max(240, state.els.previewWrap.clientWidth || (state.expanded ? 716 : 466));
    const boxH = Math.max(110, state.els.previewWrap.clientHeight || (state.expanded ? 340 : 220));
    const availW = boxW - 28;
    const availH = boxH - 28;
    if (meta.width <= availW && meta.height <= availH) return 1;
    return Math.max(0.2, Math.min(1, availW / meta.width, availH / meta.height));
  }

  function renderDrawerContent() {
    if (!state.els || !state.extracted) return;
    const { meta } = state.extracted;
    state.els.title.textContent = `${meta.label} (${meta.width}×${meta.height})`;

    const scale = computePreviewScale(meta);
    const roundedScale = Number(scale.toFixed(3));
    const previewKey = `${state.extracted.htmlCode.length}:${state.previewTheme}:${meta.label}:${roundedScale}`;
    if (previewKey !== lastPreviewKey) {
      lastPreviewKey = previewKey;
      state.els.preview.srcdoc = state.extracted.buildPreviewDoc(state.previewTheme, {
        scale: roundedScale,
        naturalWidth: meta.width,
        naturalHeight: meta.height
      });
    }

    state.els.btnFit.setAttribute('aria-pressed', String(state.previewFit));
    state.els.btnFit.textContent = scale < 0.99 ? `Fit ${Math.round(scale * 100)}%` : (state.previewFit ? 'Fit' : '1:1');
    state.els.btnExpand.setAttribute('aria-pressed', String(state.expanded));

    state.els.themeBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.theme === state.previewTheme));
    });

    state.els.tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === state.activeTab;
      btn.setAttribute('aria-pressed', String(active));
      btn.tabIndex = active ? 0 : -1;
    });

    const isTokens = state.activeTab === 'tokens';
    state.els.codeWrap.style.display = isTokens ? 'none' : 'block';
    state.els.tokensPane.classList.toggle('visible', isTokens);
    state.els.btnCopy.textContent = isTokens ? 'Copy JSON' : 'Copy Code';

    if (isTokens) {
      renderTokensPane();
    } else {
      state.els.code.textContent = getActiveCopyText();
    }
  }

  async function selectElement(el) {
    if (!el || el.nodeType !== 1 || globalScope.__UIGRAB_EXTRACTOR__.isUIGrabNode(el)) return;
    state.selectedEl = el;
    state.hoveredEl = el;
    state.locked = true;
    lastPreviewKey = '';

    state.extracted = globalScope.__UIGRAB_EXTRACTOR__.extractComponent(el, {
      includeAnimations: state.settings.includeAnimations,
      includeFonts: state.settings.includeFonts,
      includeTokens: state.settings.includeTokens,
      doc: document,
      baseHref: location.href
    });

    updateBox(el);
    state.els.drawer.classList.add('open');
    renderDrawerContent();

    if (state.settings.autoCopyOnPick) {
      const ok = await writeClipboard(getActiveCopyText());
      announce(ok ? 'Copied automatically' : 'Copy failed', ok ? 'ok' : 'err');
    } else if (state.extracted.truncated) {
      announce('Large block trimmed cleanly to 180 nodes');
    }
  }

  function bindDrawerEvents() {
    const els = state.els;

    els.btnClose.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setActive(false);
    });

    els.btnRepick.addEventListener('click', (e) => {
      e.stopPropagation();
      state.locked = false;
      els.drawer.classList.remove('open');
      updateBox(state.hoveredEl);
    });

    els.btnOptions.addEventListener('click', () => {
      try {
        chrome.runtime.sendMessage({ type: 'UIGRAB_OPEN_OPTIONS' });
      } catch {
        // Ignore outside extension context.
      }
    });

    els.btnParent.addEventListener('click', () => {
      const cur = state.locked ? state.selectedEl : state.hoveredEl;
      if (cur?.parentElement && cur.parentElement !== document.documentElement) {
        if (state.locked) selectElement(cur.parentElement);
        else {
          state.hoveredEl = cur.parentElement;
          updateBox(cur.parentElement);
        }
      }
    });

    els.btnChild.addEventListener('click', () => {
      const cur = state.locked ? state.selectedEl : state.hoveredEl;
      const first = cur?.firstElementChild;
      if (first && !globalScope.__UIGRAB_EXTRACTOR__.isUIGrabNode(first)) {
        if (state.locked) selectElement(first);
        else {
          state.hoveredEl = first;
          updateBox(first);
        }
      }
    });

    els.btnFit.addEventListener('click', () => {
      state.previewFit = !state.previewFit;
      lastPreviewKey = '';
      renderDrawerContent();
    });

    els.btnExpand.addEventListener('click', () => {
      state.expanded = !state.expanded;
      els.drawer.classList.toggle('expanded', state.expanded);
      els.previewWrap.style.height = '';
      // Re-clamp drawer into viewport after width change
      if (els.drawer.style.left) {
        const clampedLeft = Math.max(8, Math.min(window.innerWidth - els.drawer.offsetWidth - 8, parseFloat(els.drawer.style.left) || 8));
        els.drawer.style.left = `${Math.round(clampedLeft)}px`;
      }
      lastPreviewKey = '';
      renderDrawerContent();
    });

    // Vertical preview/code splitter drag resize
    let splitDrag = null;
    els.splitter.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      splitDrag = { py: e.clientY, h: els.previewWrap.getBoundingClientRect().height };
      els.splitter.setPointerCapture(e.pointerId);
    });
    els.splitter.addEventListener('pointermove', (e) => {
      if (!splitDrag) return;
      const maxH = Math.max(200, Math.round(window.innerHeight * 0.56));
      const nextH = Math.max(110, Math.min(maxH, splitDrag.h + (e.clientY - splitDrag.py)));
      els.previewWrap.style.height = `${Math.round(nextH)}px`;
    });
    const endSplit = () => {
      if (!splitDrag) return;
      splitDrag = null;
      if (state.previewFit) {
        lastPreviewKey = '';
        renderDrawerContent();
      }
    };
    els.splitter.addEventListener('pointerup', endSplit);
    els.splitter.addEventListener('pointercancel', endSplit);

    els.themeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewTheme = btn.dataset.theme;
        lastPreviewKey = '';
        renderDrawerContent();
      });
    });

    els.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        renderDrawerContent();
      });
    });

    els.tabBar.addEventListener('keydown', (e) => {
      const items = els.tabBtns;
      const idx = items.indexOf(state.shadow.activeElement);
      if (idx === -1) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % items.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = items.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        items[nextIdx].focus();
        state.activeTab = items[nextIdx].dataset.tab;
        renderDrawerContent();
      }
    });

    els.btnCopy.addEventListener('click', async () => {
      const ok = await writeClipboard(getActiveCopyText());
      announce(ok ? 'Copied' : 'Copy failed', ok ? 'ok' : 'err');
    });

    // Draggable header
    let dragStart = null;
    els.dragHandle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const r = els.drawer.getBoundingClientRect();
      dragStart = { px: e.clientX, py: e.clientY, left: r.left, top: r.top };
      els.dragHandle.setPointerCapture(e.pointerId);
    });
    els.dragHandle.addEventListener('pointermove', (e) => {
      if (!dragStart) return;
      const dx = e.clientX - dragStart.px;
      const dy = e.clientY - dragStart.py;
      const nx = Math.max(8, Math.min(window.innerWidth - els.drawer.offsetWidth - 8, dragStart.left + dx));
      const ny = Math.max(8, Math.min(window.innerHeight - els.drawer.offsetHeight - 8, dragStart.top + dy));
      els.drawer.style.right = 'auto';
      els.drawer.style.left = `${Math.round(nx)}px`;
      els.drawer.style.top = `${Math.round(ny)}px`;
    });
    const endDrag = () => { dragStart = null; };
    els.dragHandle.addEventListener('pointerup', endDrag);
    els.dragHandle.addEventListener('pointercancel', endDrag);
  }

  function isFromHud(event) {
    return event.composedPath?.().includes(state.host);
  }

  function onPointerMove(e) {
    if (!state.active || state.locked || isFromHud(e)) return;
    state.lastPointer = { x: e.clientX, y: e.clientY };
    if (state.moveRaf) return;
    state.moveRaf = requestAnimationFrame(() => {
      state.moveRaf = 0;
      if (!state.active || state.locked || !state.lastPointer) return;
      const target = document.elementFromPoint(state.lastPointer.x, state.lastPointer.y);
      if (!target || target === state.hoveredEl || globalScope.__UIGRAB_EXTRACTOR__.isUIGrabNode(target)) return;
      state.hoveredEl = target;
      updateBox(target);
    });
  }

  function onClick(e) {
    if (!state.active || isFromHud(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const target = state.hoveredEl || document.elementFromPoint(e.clientX, e.clientY);
    if (target) selectElement(target);
  }

  function onWheel(e) {
    if (!state.active || !e.altKey || isFromHud(e)) return;
    e.preventDefault();
    const cur = state.locked ? state.selectedEl : state.hoveredEl;
    if (!cur) return;
    if (e.deltaY < 0 && cur.parentElement && cur.parentElement !== document.documentElement) {
      if (state.locked) selectElement(cur.parentElement);
      else {
        state.hoveredEl = cur.parentElement;
        updateBox(cur.parentElement);
      }
    } else if (e.deltaY > 0 && cur.firstElementChild && !globalScope.__UIGRAB_EXTRACTOR__.isUIGrabNode(cur.firstElementChild)) {
      if (state.locked) selectElement(cur.firstElementChild);
      else {
        state.hoveredEl = cur.firstElementChild;
        updateBox(cur.firstElementChild);
      }
    }
  }

  function onKeyDown(e) {
    if (!state.active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setActive(false);
      return;
    }

    const cur = state.locked ? state.selectedEl : state.hoveredEl;
    if (!cur || isFromHud(e)) return;

    if (e.key === 'ArrowUp' && cur.parentElement && cur.parentElement !== document.documentElement) {
      e.preventDefault();
      if (state.locked) selectElement(cur.parentElement);
      else {
        state.hoveredEl = cur.parentElement;
        updateBox(cur.parentElement);
      }
    } else if (e.key === 'ArrowDown' && cur.firstElementChild && !globalScope.__UIGRAB_EXTRACTOR__.isUIGrabNode(cur.firstElementChild)) {
      e.preventDefault();
      if (state.locked) selectElement(cur.firstElementChild);
      else {
        state.hoveredEl = cur.firstElementChild;
        updateBox(cur.firstElementChild);
      }
    } else if (e.key === 'Enter' && !state.locked && state.hoveredEl) {
      e.preventDefault();
      selectElement(state.hoveredEl);
    }
  }

  function onScrollOrResize() {
    if (!state.active || state.scrollRaf) return;
    state.scrollRaf = requestAnimationFrame(() => {
      state.scrollRaf = 0;
      if (!state.active) return;
      updateBox(state.locked ? state.selectedEl : state.hoveredEl);
    });
  }

  async function loadSettings() {
    try {
      if (chrome?.storage?.local) {
        const stored = await chrome.storage.local.get(DEFAULTS);
        state.settings = { ...DEFAULTS, ...stored };
        state.activeTab = state.settings.defaultTab || 'html';
        state.previewTheme = state.settings.previewTheme || 'source';
      }
    } catch {
      // Ignore outside extension runtime.
    }
  }

  function teardownSynchronously() {
    state.active = false;
    state.locked = false;
    state.hoveredEl = null;
    state.selectedEl = null;
    lastPreviewKey = '';
    if (state.moveRaf) cancelAnimationFrame(state.moveRaf);
    if (state.scrollRaf) cancelAnimationFrame(state.scrollRaf);
    state.moveRaf = 0;
    state.scrollRaf = 0;
    document.removeEventListener('pointermove', onPointerMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('wheel', onWheel, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('scroll', onScrollOrResize, true);
    window.removeEventListener('resize', onScrollOrResize);
    if (state.host) {
      state.host.remove();
      state.host = null;
      state.shadow = null;
      state.els = null;
    }
    document.querySelectorAll('#uigrab-root, [data-uigrab]').forEach((node) => node.remove());
  }

  async function setActive(next) {
    const active = Boolean(next);
    if (!active) {
      teardownSynchronously();
      try {
        chrome?.runtime?.sendMessage?.({ type: 'UIGRAB_STATE_CHANGED', active: false });
      } catch {
        // Context may have been reloaded; DOM cleanup already succeeded synchronously.
      }
      return false;
    }

    if (state.active) return true;
    state.active = true;
    await loadSettings();
    if (!state.active) return false;
    ensureHost();
    document.addEventListener('pointermove', onPointerMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    try {
      chrome?.runtime?.sendMessage?.({ type: 'UIGRAB_STATE_CHANGED', active: true });
    } catch {
      // Ignore outside extension context.
    }
    return true;
  }

  if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === 'UIGRAB_TOGGLE') {
        (async () => {
          const active = await setActive(!state.active);
          sendResponse({ active });
        })();
        return true;
      }
      if (message?.type === 'UIGRAB_SET_ACTIVE') {
        (async () => {
          const active = await setActive(Boolean(message.active));
          sendResponse({ active });
        })();
        return true;
      }
      return false;
    });
  }

  globalScope.__UIGRAB_HUD__ = {
    version: HUD_VERSION,
    setActive,
    selectElement,
    destroy: teardownSynchronously,
    getState: () => state
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
