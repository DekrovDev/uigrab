import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/shared/extractor.js';

const extractor = globalThis.__UIGRAB_EXTRACTOR__;

function makeStyleMap(entries) {
  const map = new Map(Object.entries(entries));
  return {
    ...entries,
    getPropertyValue(prop) {
      return map.get(prop) ?? '';
    },
    get length() {
      return map.size;
    },
    [Symbol.iterator]: function* () {
      yield* map.keys();
    }
  };
}

function makeFakeElement(tag, attrs = {}, styleEntries = {}, children = []) {
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    id: attrs.id || '',
    className: attrs.class || '',
    _attrs: new Map(Object.entries(attrs)),
    _style: makeStyleMap(styleEntries),
    children: [],
    childNodes: [],
    parentElement: null,
    ownerDocument: null,
    get attributes() {
      return Array.from(this._attrs.entries()).map(([name, value]) => ({ name, value }));
    },
    getAttribute(name) {
      return this._attrs.get(name) ?? null;
    },
    setAttribute(name, value) {
      const str = String(value);
      this._attrs.set(name, str);
      if (name === 'id') this.id = str;
      if (name === 'class') this.className = str;
    },
    hasAttribute(name) {
      return this._attrs.has(name);
    },
    removeAttribute(name) {
      this._attrs.delete(name);
      if (name === 'id') this.id = '';
      if (name === 'class') this.className = '';
    },
    closest(selector) {
      let cur = this;
      while (cur) {
        if (selector.includes('#uigrab-root') && cur.id === 'uigrab-root') return cur;
        if (selector.includes('[data-uigrab]') && cur.hasAttribute('data-uigrab')) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    matches(selector) {
      if (selector === '.card' && this.className.split(/\s+/).includes('card')) return true;
      if (selector === '.cta' && this.className.split(/\s+/).includes('cta')) return true;
      if (selector === tag.toLowerCase()) return true;
      return false;
    },
    getBoundingClientRect() {
      return { width: 320, height: 140, left: 10, top: 10, right: 330, bottom: 150 };
    },
    querySelectorAll(sel) {
      const out = [];
      function walk(node) {
        for (const c of node.children) {
          if (c.tagName.toLowerCase() === sel.toLowerCase() || (sel === '[data-ug]' && c.hasAttribute('data-ug'))) {
            out.push(c);
          }
          walk(c);
        }
      }
      walk(this);
      return out;
    },
    cloneNode(deep = true) {
      const copy = makeFakeElement(this.tagName, Object.fromEntries(this._attrs), Object.fromEntries(Object.entries(this._style).filter(([k]) => typeof this._style[k] === 'string')));
      copy._style = this._style;
      copy.ownerDocument = this.ownerDocument;
      if (deep) {
        for (const ch of this.childNodes) {
          const clonedChild = ch.cloneNode(true);
          clonedChild.parentElement = copy;
          copy.childNodes.push(clonedChild);
          if (clonedChild.nodeType === 1) copy.children.push(clonedChild);
        }
      }
      return copy;
    },
    remove() {
      if (!this.parentElement) return;
      this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
      this.parentElement.childNodes = this.parentElement.childNodes.filter((c) => c !== this);
    }
  };

  for (const ch of children) {
    ch.parentElement = el;
    el.childNodes.push(ch);
    if (ch.nodeType === 1) el.children.push(ch);
  }
  return el;
}

function makeText(text) {
  return {
    nodeType: 3,
    nodeValue: text,
    cloneNode() {
      return makeText(this.nodeValue);
    }
  };
}

test('rgbToHex normalizes opaque and transparent colors cleanly', () => {
  assert.equal(extractor.rgbToHex('rgb(56, 189, 248)'), '#38bdf8');
  assert.equal(extractor.rgbToHex('rgba(0, 0, 0, 0)'), 'transparent');
  assert.equal(extractor.rgbToHex('rgba(16, 18, 24, 0.9)'), 'rgba(16, 18, 24, 0.9)');
});

test('styleMapToTailwindClasses maps flex, spacing, radius, color, and typography', () => {
  const classes = extractor.styleMapToTailwindClasses({
    display: 'flex',
    'flex-direction': 'column',
    'align-items': 'center',
    gap: '16px',
    padding: '12px 24px',
    'border-radius': '12px',
    'background-color': '#18181b',
    color: '#ffffff',
    'font-size': '14px',
    'font-weight': '600',
    cursor: 'pointer'
  });

  assert.match(classes, /\bflex\b/);
  assert.match(classes, /\bflex-col\b/);
  assert.match(classes, /\bitems-center\b/);
  assert.match(classes, /\bgap-4\b/);
  assert.match(classes, /\bpy-3\b/);
  assert.match(classes, /\bpx-6\b/);
  assert.match(classes, /\brounded-xl\b/);
  assert.match(classes, /bg-\[#18181b\]/);
  assert.match(classes, /text-\[#ffffff\]/);
  assert.match(classes, /\bfont-semibold\b/);
  assert.match(classes, /\bcursor-pointer\b/);
});

test('extractComponent handles cross-origin CORS stylesheets, strips onclick/uigrab nodes, extracts SVG, keyframes, fonts, and AI spec', () => {
  const svgPath = makeFakeElement('path', { d: 'M5 12h14' }, { stroke: '#38bdf8', 'stroke-width': '2px' });
  const svgIcon = makeFakeElement('svg', { viewBox: '0 0 24 24', width: '16', height: '16' }, { display: 'block', width: '16px', height: '16px' }, [svgPath]);
  const btn = makeFakeElement(
    'button',
    { class: 'cta', onclick: 'evil()', href: '/go' },
    {
      display: 'inline-flex',
      'align-items': 'center',
      gap: '8px',
      'padding-top': '10px',
      'padding-right': '16px',
      'padding-bottom': '10px',
      'padding-left': '16px',
      'border-top-left-radius': '10px',
      'border-top-right-radius': '10px',
      'border-bottom-right-radius': '10px',
      'border-bottom-left-radius': '10px',
      'background-color': 'rgb(56, 189, 248)',
      color: 'rgb(8, 16, 24)',
      'font-family': '"Space Grotesk", sans-serif',
      'font-size': '14px',
      'font-weight': '600',
      'animation-name': 'ugPulse',
      animation: 'ugPulse 2s ease infinite',
      cursor: 'pointer'
    },
    [svgIcon, makeText('Launch')]
  );
  const hudNoise = makeFakeElement('div', { id: 'uigrab-root' }, {});
  const card = makeFakeElement(
    'div',
    { class: 'card' },
    {
      display: 'flex',
      'flex-direction': 'column',
      'background-color': 'rgb(17, 19, 24)',
      'border-top-left-radius': '16px',
      'border-top-right-radius': '16px',
      'border-bottom-right-radius': '16px',
      'border-bottom-left-radius': '16px',
      color: 'rgb(248, 250, 252)'
    },
    [btn, hudNoise]
  );

  const fontLinkEl = makeFakeElement('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600&display=swap' });

  const fakeDoc = {
    location: { href: 'https://example.com/demo' },
    querySelectorAll(sel) {
      if (sel.includes('link')) return [fontLinkEl];
      return [];
    },
    styleSheets: [
      {
        get cssRules() {
          throw new Error('SecurityError: cross-origin stylesheet blocked');
        }
      },
      {
        cssRules: [
          {
            type: 7,
            name: 'ugPulse',
            cssText: '@keyframes ugPulse { 0% { opacity: 1; } 50% { opacity: 0.7; } 100% { opacity: 1; } }'
          },
          {
            type: 1,
            selectorText: '.cta:hover',
            style: makeStyleMap({ transform: 'translateY(-1px)', cssText: 'transform: translateY(-1px);' })
          }
        ]
      }
    ],
    defaultView: {
      getComputedStyle(el) {
        return el._style;
      }
    }
  };
  fakeDoc.styleSheets[1].cssRules[1].style.cssText = 'transform: translateY(-1px);';
  card.ownerDocument = fakeDoc;
  btn.ownerDocument = fakeDoc;
  svgIcon.ownerDocument = fakeDoc;
  svgPath.ownerDocument = fakeDoc;

  const out = extractor.extractComponent(card, { doc: fakeDoc, baseHref: 'https://example.com/demo' });

  assert.equal(out.truncated, false);
  assert.ok(!out.htmlCode.includes('onclick'), 'inline on* handler must be stripped');
  assert.ok(!out.htmlCode.includes('uigrab-root'), 'HUD noise must be removed');
  assert.match(out.standaloneHtmlCss, /https:\/\/fonts\.googleapis\.com/);
  assert.match(out.standaloneHtmlCss, /@keyframes ugPulse/);
  assert.match(out.standaloneHtmlCss, /:hover/);
  assert.match(out.tailwindHtml, /inline-flex/);
  assert.equal(out.svgs.length, 1);
  assert.match(out.svgs[0], /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.ok(out.tokens.fonts.includes('Space Grotesk'));
  assert.ok(out.tokens.animations.includes('ugPulse'));
  assert.ok(out.tokens.colors.some((c) => c.hex === '#38bdf8'));
  assert.match(out.aiSpec, /# UI Component Spec/);
  assert.match(out.buildPreviewDoc('dark'), /<!DOCTYPE html>/);
});

test('extractComponent strips Firefox noise (outline-style: none, transition-duration: 0s, inset: auto, SVG child text props)', () => {
  const pathEl = makeFakeElement('path', { d: 'M0 0h10v10z' }, {
    display: 'inline',
    'font-family': 'serif',
    'font-size': '15px',
    'line-height': 'normal',
    color: '#e7e9ea',
    outline: '#e7e9ea 3px',
    'outline-style': 'none',
    'outline-offset': '0px',
    transition: 'all',
    'transition-duration': '0s',
    fill: '#e7e9ea',
    stroke: 'none',
    'stroke-width': '1px'
  });
  const svgRoot = makeFakeElement('svg', { viewBox: '0 0 24 24' }, {
    display: 'block',
    position: 'relative',
    inset: 'auto',
    'z-index': 'auto',
    width: '26.25px',
    height: '26.25px',
    'font-family': 'serif',
    outline: '#e7e9ea 3px',
    'outline-style': 'none',
    'outline-offset': '0px',
    transition: 'all',
    'transition-duration': '0s',
    'box-shadow': 'none',
    opacity: '1',
    transform: 'none',
    fill: '#e7e9ea',
    stroke: 'none',
    cursor: 'pointer'
  }, [pathEl]);

  const fakeDoc = {
    location: { href: 'https://x.com/' },
    querySelectorAll() { return []; },
    styleSheets: [],
    defaultView: { getComputedStyle: (el) => el._style }
  };
  svgRoot.ownerDocument = fakeDoc;
  pathEl.ownerDocument = fakeDoc;

  const out = extractor.extractComponent(svgRoot, { doc: fakeDoc, baseHref: 'https://x.com/' });
  assert.doesNotMatch(out.cssCode, /inset:\s*auto/);
  assert.doesNotMatch(out.cssCode, /outline:/);
  assert.doesNotMatch(out.cssCode, /transition:\s*all/);
  assert.doesNotMatch(out.cssCode, /font-family:\s*serif/);
  assert.doesNotMatch(out.cssCode, /stroke-width:\s*1px/);
  assert.match(out.cssCode, /width:\s*26\.25px/);
  assert.match(out.cssCode, /fill:\s*#e7e9ea/);
});

test('extractComponent uses #090909 preview backdrop for light ink on transparent dark pages and keeps flex container props off SVG children', () => {
  const pathEl = makeFakeElement('path', { d: 'M0 0h10v10z' }, {
    display: 'inline',
    fill: '#e7e9ea'
  });
  const svgEl = makeFakeElement('svg', { viewBox: '0 0 24 24' }, {
    display: 'block',
    'flex-direction': 'row',
    'flex-wrap': 'nowrap',
    'align-content': 'normal',
    width: '26.25px',
    height: '26.25px',
    color: '#e7e9ea',
    fill: '#e7e9ea',
    backgroundColor: 'rgba(0, 0, 0, 0)'
  }, [pathEl]);
  const flexParent = makeFakeElement('div', {}, {
    display: 'flex',
    backgroundColor: 'rgba(0, 0, 0, 0)'
  }, [svgEl]);
  svgEl.parentElement = flexParent;

  const fakeDoc = {
    location: { href: 'https://x.com/' },
    body: { _style: makeStyleMap({ backgroundColor: 'rgba(0, 0, 0, 0)' }) },
    documentElement: { _style: makeStyleMap({ backgroundColor: 'rgba(0, 0, 0, 0)' }) },
    querySelectorAll() { return []; },
    styleSheets: [],
    defaultView: { getComputedStyle: (el) => el._style }
  };
  flexParent.ownerDocument = fakeDoc;
  svgEl.ownerDocument = fakeDoc;
  pathEl.ownerDocument = fakeDoc;

  const out = extractor.extractComponent(svgEl, { doc: fakeDoc, baseHref: 'https://x.com/' });
  assert.doesNotMatch(out.cssCode, /flex-direction:\s*row/);
  assert.doesNotMatch(out.cssCode, /flex-wrap:\s*nowrap/);
  assert.doesNotMatch(out.cssCode, /align-content:\s*normal/);
  const autoPreview = out.buildPreviewDoc('auto');
  assert.match(autoPreview, /background-color:\s*#090909/);
});

test('extractComponent drops ::placeholder on non-inputs and redundant flex/place/default-serif declarations', () => {
  const label = makeFakeElement('span', { class: 'card' }, {
    display: 'inline',
    'font-family': 'serif',
    color: '#e7e9ea'
  }, [makeText('Dekrov')]);

  const innerBox = makeFakeElement('div', { class: 'card' }, {
    display: 'flex',
    'align-items': 'center',
    'align-content': 'flex-start',
    'place-items': 'center normal',
    'place-content': 'flex-start normal',
    flex: '0 0 auto',
    'flex-shrink': '0',
    'font-family': 'serif',
    color: '#e7e9ea'
  }, [label]);

  const outerFlex = makeFakeElement('button', { class: 'card' }, {
    display: 'flex',
    'font-family': 'serif'
  }, [innerBox]);
  innerBox.parentElement = outerFlex;
  label.parentElement = innerBox;

  const fakeDoc = {
    location: { href: 'https://x.com/' },
    querySelectorAll() { return []; },
    styleSheets: [{
      href: null,
      cssRules: [
        { type: 1, selectorText: '.card::placeholder', style: { cssText: 'color: rgb(117, 117, 117);' } },
        { type: 1, selectorText: '.card:hover', style: { cssText: 'opacity: 0.9;' } }
      ]
    }],
    defaultView: { getComputedStyle: (el) => el._style }
  };
  outerFlex.ownerDocument = fakeDoc;
  innerBox.ownerDocument = fakeDoc;
  label.ownerDocument = fakeDoc;

  const out = extractor.extractComponent(outerFlex, { doc: fakeDoc, baseHref: 'https://x.com/' });
  assert.doesNotMatch(out.cssCode, /::placeholder/);
  assert.match(out.cssCode, /:hover/);
  assert.doesNotMatch(out.cssCode, /place-items:/);
  assert.doesNotMatch(out.cssCode, /place-content:/);
  assert.doesNotMatch(out.cssCode, /flex-shrink:\s*0/);
  // Direct text node on span keeps its font-family; wrapper button/div drop default serif
  assert.equal((out.cssCode.match(/font-family:\s*serif/g) || []).length, 1);

  const scaledPreview = out.buildPreviewDoc('source', { scale: 0.5, naturalWidth: 600, naturalHeight: 800 });
  assert.match(scaledPreview, /transform:\s*scale\(0\.5\)/);
  assert.match(scaledPreview, /width:\s*300px;\s*height:\s*400px/);
});
