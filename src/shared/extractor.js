/**
 * UIGrab local DOM, CSS, Tailwind, keyframe, font, SVG, and AI Spec extraction engine.
 * Works both inside browser content scripts (IIFE/global) and in Node tests.
 */
(function initUIGrabExtractor(globalScope) {
  'use strict';

  const MAX_ELEMENTS = 180;

  const IGNORED_TAGS = new Set(['SCRIPT', 'NOSCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE']);

  const CURATED_PROPERTIES = [
    // Layout & positioning
    'display', 'position', 'inset', 'z-index', 'overflow', 'overflow-x', 'overflow-y',
    'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'row-gap', 'column-gap',
    'flex', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-self', 'order',
    'grid-template-columns', 'grid-template-rows', 'grid-auto-flow', 'place-items', 'place-content',
    // Box model & sizing
    'box-sizing', 'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height', 'aspect-ratio',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    // Typography
    'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
    'text-align', 'text-transform', 'text-decoration', 'white-space', 'word-break', 'color',
    '-webkit-text-fill-color',
    // Surface & border
    'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
    'background-clip', '-webkit-background-clip',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
    'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
    'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
    'outline', 'outline-offset', 'box-shadow', 'opacity', 'backdrop-filter', 'filter', 'mix-blend-mode',
    // Interaction & motion
    'cursor', 'transform', 'transform-origin', 'transition', 'animation', 'animation-name',
    'fill', 'stroke', 'stroke-width', 'object-fit', 'list-style'
  ];

  const DEFAULT_BASELINE = {
    display: 'block',
    position: 'static',
    inset: 'auto',
    'z-index': 'auto',
    overflow: 'visible',
    'overflow-x': 'visible',
    'overflow-y': 'visible',
    'flex-direction': 'row',
    'flex-wrap': 'nowrap',
    'justify-content': 'normal',
    'align-items': 'normal',
    'align-content': 'normal',
    gap: 'normal',
    'row-gap': 'normal',
    'column-gap': 'normal',
    flex: '0 1 auto',
    'flex-grow': '0',
    'flex-shrink': '1',
    'flex-basis': 'auto',
    'align-self': 'auto',
    order: '0',
    'grid-template-columns': 'none',
    'grid-template-rows': 'none',
    'grid-auto-flow': 'row',
    'place-items': 'normal',
    'place-content': 'normal',
    'box-sizing': 'content-box',
    width: 'auto',
    'min-width': 'auto',
    'max-width': 'none',
    height: 'auto',
    'min-height': 'auto',
    'max-height': 'none',
    'aspect-ratio': 'auto',
    'margin-top': '0px',
    'margin-right': '0px',
    'margin-bottom': '0px',
    'margin-left': '0px',
    'padding-top': '0px',
    'padding-right': '0px',
    'padding-bottom': '0px',
    'padding-left': '0px',
    'font-style': 'normal',
    'font-weight': '400',
    'line-height': 'normal',
    'letter-spacing': 'normal',
    'text-align': 'start',
    'text-transform': 'none',
    'text-decoration': 'none',
    'white-space': 'normal',
    'word-break': 'normal',
    'background-color': 'rgba(0, 0, 0, 0)',
    'background-image': 'none',
    'background-size': 'auto',
    'background-position': '0% 0%',
    'background-repeat': 'repeat',
    'background-clip': 'border-box',
    '-webkit-background-clip': 'border-box',
    'border-top-width': '0px',
    'border-right-width': '0px',
    'border-bottom-width': '0px',
    'border-left-width': '0px',
    'border-top-style': 'none',
    'border-right-style': 'none',
    'border-bottom-style': 'none',
    'border-left-style': 'none',
    'border-top-left-radius': '0px',
    'border-top-right-radius': '0px',
    'border-bottom-right-radius': '0px',
    'border-bottom-left-radius': '0px',
    'outline-offset': '0px',
    'box-shadow': 'none',
    opacity: '1',
    'backdrop-filter': 'none',
    filter: 'none',
    'mix-blend-mode': 'normal',
    cursor: 'auto',
    transform: 'none',
    animation: 'none',
    'animation-name': 'none',
    'object-fit': 'fill',
    'list-style': 'outside none disc'
  };

  const SVG_CHILD_TAGS = new Set(['g', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'use']);
  const SVG_ALLOWED_PROPS = new Set(['display', 'opacity', 'fill', 'stroke', 'stroke-width', 'transform', 'transform-origin', 'cursor', 'transition', 'animation', 'animation-name', 'mix-blend-mode', 'filter']);

  function isUIGrabNode(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.id === 'uigrab-root' || el.hasAttribute?.('data-uigrab')) return true;
    return Boolean(el.closest?.('#uigrab-root, [data-uigrab]'));
  }

  function rgbToHex(input) {
    if (!input || typeof input !== 'string') return '';
    const trimmed = input.trim();
    if (trimmed.startsWith('#')) return trimmed.toLowerCase();
    const m = trimmed.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i);
    if (!m) return trimmed;
    const r = Math.max(0, Math.min(255, Math.round(Number(m[1]))));
    const g = Math.max(0, Math.min(255, Math.round(Number(m[2]))));
    const b = Math.max(0, Math.min(255, Math.round(Number(m[3]))));
    let a = 1;
    if (m[4] !== undefined) {
      a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    }
    if (a <= 0.004) return 'transparent';
    const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    if (a >= 0.996) return hex;
    return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
  }

  function normalizeCSSColors(val) {
    if (!val || typeof val !== 'string') return val;
    return val.replace(/rgba?\([^)]+\)/gi, (match) => rgbToHex(match));
  }

  function resolveUrl(raw, baseHref) {
    if (!raw || typeof raw !== 'string') return raw;
    const t = raw.trim();
    if (!t || t.startsWith('data:') || t.startsWith('blob:') || t.startsWith('#') || t.startsWith('javascript:')) {
      return t;
    }
    try {
      return new URL(t, baseHref || 'https://example.com').href;
    } catch {
      return t;
    }
  }

  function formatSpacingBox(top, right, bottom, left) {
    if (top === right && right === bottom && bottom === left) return top;
    if (top === bottom && left === right) return `${top} ${right}`;
    if (left === right) return `${top} ${right} ${bottom}`;
    return `${top} ${right} ${bottom} ${left}`;
  }

  function summarizeElement(el, doc) {
    if (!el || el.nodeType !== 1) return { label: 'none', tag: '', width: 0, height: 0, font: '', colors: [] };
    const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { width: 0, height: 0 };
    const win = doc?.defaultView || globalScope;
    const cs = win?.getComputedStyle ? win.getComputedStyle(el) : null;
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter((c) => c && !c.startsWith('uigrab')).slice(0, 2).map((c) => `.${c}`).join('')
      : '';
    const idPart = el.id ? `#${el.id}` : '';
    const colors = [];
    if (cs) {
      const bg = rgbToHex(cs.backgroundColor);
      const fg = rgbToHex(cs.color);
      if (bg && bg !== 'transparent') colors.push(bg);
      if (fg && fg !== 'transparent' && !colors.includes(fg)) colors.push(fg);
    }
    const fontFamily = cs?.fontFamily ? cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim() : '';
    const fontSize = cs?.fontSize || '';
    return {
      label: `${tag}${idPart}${cls}`,
      tag,
      width: Math.round(rect.width || 0),
      height: Math.round(rect.height || 0),
      font: fontFamily && fontSize ? `${fontFamily} ${fontSize}` : fontSize || fontFamily,
      colors
    };
  }

  function colorLuminance(str) {
    if (!str || typeof str !== 'string') return 0;
    const hex = rgbToHex(str);
    const m = hex.match(/^#([0-9a-f]{6})$/i);
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function findEffectiveBackground(el, doc) {
    const win = doc?.defaultView || globalScope;
    if (!win?.getComputedStyle) return '#090909';
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = win.getComputedStyle(cur);
      const bg = rgbToHex(cs.backgroundColor);
      if (bg && bg !== 'transparent') return bg;
      cur = cur.parentElement;
    }
    const bodyBg = doc?.body ? rgbToHex(win.getComputedStyle(doc.body).backgroundColor) : '';
    if (bodyBg && bodyBg !== 'transparent') return bodyBg;
    const htmlBg = doc?.documentElement ? rgbToHex(win.getComputedStyle(doc.documentElement).backgroundColor) : '';
    if (htmlBg && htmlBg !== 'transparent') return htmlBg;

    // Fallback: match dark stage if element foreground ink/fill is light (e.g. light icons on dark canvas)
    const elCs = win.getComputedStyle(el);
    const ink = elCs.getPropertyValue('fill') && elCs.getPropertyValue('fill') !== 'none'
      ? elCs.getPropertyValue('fill')
      : elCs.getPropertyValue('color');
    if (colorLuminance(ink) > 0.55) return '#090909';
    if (elCs.getPropertyValue('color-scheme')?.includes('dark')) return '#090909';
    return '#ffffff';
  }

  function sanitizeAttributes(clone, orig, baseHref) {
    const removeNames = [];
    for (const attr of Array.from(clone.attributes || [])) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on') || name.startsWith('data-uigrab')) {
        removeNames.push(attr.name);
        continue;
      }
      if ((name === 'href' || name === 'src' || name === 'poster') && attr.value) {
        if (attr.value.trim().toLowerCase().startsWith('javascript:')) {
          clone.setAttribute(attr.name, '#');
        } else if (name === 'src' || name === 'poster' || (name === 'href' && !attr.value.startsWith('#'))) {
          clone.setAttribute(attr.name, resolveUrl(attr.value, baseHref));
        }
      }
    }
    for (const name of removeNames) clone.removeAttribute(name);

    if (clone.tagName?.toUpperCase() === 'SVG' && !clone.getAttribute('xmlns')) {
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
    if (orig && (orig.tagName === 'INPUT' || orig.tagName === 'TEXTAREA') && orig.value && !clone.getAttribute('value')) {
      if (orig.type !== 'password') {
        clone.setAttribute('value', orig.value);
      }
    }
  }

  function collectPairs(rootEl, doc, baseHref) {
    const cloneRoot = rootEl.cloneNode(true);
    const pairs = [];
    let truncated = false;

    function walk(orig, clone) {
      if (!orig || !clone || orig.nodeType !== 1 || clone.nodeType !== 1) return;
      if (pairs.length >= MAX_ELEMENTS) {
        truncated = true;
        return;
      }
      if (isUIGrabNode(orig) || IGNORED_TAGS.has(orig.tagName?.toUpperCase())) {
        clone.remove();
        return;
      }

      sanitizeAttributes(clone, orig, baseHref);
      const index = pairs.length;
      pairs.push({ index, orig, clone });

      const origChildren = Array.from(orig.children || []);
      const cloneChildren = Array.from(clone.children || []);
      for (let i = 0; i < origChildren.length && i < cloneChildren.length; i++) {
        walk(origChildren[i], cloneChildren[i]);
      }
    }

    walk(rootEl, cloneRoot);
    return { cloneRoot, pairs, truncated };
  }

  function collectAccessibleRules(doc) {
    const matchingRules = [];
    const keyframesMap = new Map();
    const fontFaces = [];
    const customVars = new Map();

    const sheets = Array.from(doc?.styleSheets || []);
    function scanRuleList(ruleList, mediaCondition = '') {
      for (const rule of Array.from(ruleList || [])) {
        try {
          if (rule.type === 1 && rule.selectorText) {
            if (rule.selectorText.includes(':')) {
              matchingRules.push({ rule, selector: rule.selectorText, media: mediaCondition });
            }
            if (rule.selectorText.includes(':root') || rule.selectorText === 'html' || rule.selectorText === 'body') {
              for (let i = 0; i < (rule.style?.length || 0); i++) {
                const prop = rule.style[i];
                if (prop.startsWith('--')) {
                  const val = rule.style.getPropertyValue(prop).trim();
                  if (val) customVars.set(prop, val);
                }
              }
            }
          } else if (rule.type === 4 && rule.cssRules) {
            const cond = mediaCondition ? `${mediaCondition} and ${rule.conditionText}` : rule.conditionText;
            scanRuleList(rule.cssRules, cond);
          } else if (rule.type === 7 && rule.name) {
            keyframesMap.set(rule.name, rule.cssText);
          } else if (rule.type === 5) {
            fontFaces.push({
              cssText: rule.cssText,
              family: rule.style?.getPropertyValue('font-family')?.replace(/['"]/g, '').trim() || ''
            });
          } else if (rule.cssRules) {
            scanRuleList(rule.cssRules, mediaCondition);
          }
        } catch {
          // Skip unreadable CSS rules safely.
        }
      }
    }

    for (const sheet of sheets) {
      try {
        scanRuleList(sheet.cssRules);
      } catch {
        // Cross-origin stylesheets throw SecurityError without CORS; computed style diffing still captures them.
      }
    }

    return { matchingRules, keyframesMap, fontFaces, customVars };
  }

  function splitSelectorList(selectorText) {
    const out = [];
    let cur = '';
    let depthParen = 0;
    let depthBracket = 0;
    let quote = '';
    for (let i = 0; i < selectorText.length; i++) {
      const ch = selectorText[i];
      if (quote) {
        cur += ch;
        if (ch === quote && selectorText[i - 1] !== '\\') quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
      } else if (ch === '(') {
        depthParen++;
        cur += ch;
      } else if (ch === ')') {
        depthParen = Math.max(0, depthParen - 1);
        cur += ch;
      } else if (ch === '[') {
        depthBracket++;
        cur += ch;
      } else if (ch === ']') {
        depthBracket = Math.max(0, depthBracket - 1);
        cur += ch;
      } else if (ch === ',' && depthParen === 0 && depthBracket === 0) {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  const PSEUDO_RE = /(::?(?:before|after|hover|focus|focus-visible|focus-within|active|placeholder|checked|disabled|first-line|first-letter))(?=$|[\s,.:#\[>+~])/gi;

  function findInteractiveRulesForPairs(pairs, accessibleRules) {
    const states = [];
    const seen = new Set();

    // Fast pre-index of classes, IDs, and tags present in the extracted subtree to skip 99% of CSS rules in O(1)
    const classSet = new Set();
    const idSet = new Set();
    const tagSet = new Set();
    for (const pair of pairs) {
      if (pair.orig.tagName) tagSet.add(pair.orig.tagName.toLowerCase());
      if (pair.orig.id) idSet.add(pair.orig.id);
      const clsStr = typeof pair.orig.className === 'string' ? pair.orig.className : pair.orig.getAttribute?.('class') || '';
      for (const c of clsStr.split(/\s+/)) {
        if (c) classSet.add(c);
      }
    }

    for (const item of accessibleRules) {
      const parts = splitSelectorList(item.selector);
      for (const part of parts) {
        if (!PSEUDO_RE.test(part)) continue;
        PSEUDO_RE.lastIndex = 0;
        const baseSelector = part.replace(PSEUDO_RE, '').trim() || '*';
        if (baseSelector !== '*') {
          const clsTokens = baseSelector.match(/\.([A-Za-z0-9_-]+)/g);
          if (clsTokens && !clsTokens.some((c) => classSet.has(c.slice(1)))) continue;
          const idTokens = baseSelector.match(/#([A-Za-z0-9_-]+)/g);
          if (idTokens && !idTokens.some((id) => idSet.has(id.slice(1)))) continue;
        }
        for (const pair of pairs) {
          let matched = false;
          try {
            matched = Boolean(pair.orig.matches?.(baseSelector));
          } catch {
            matched = false;
          }
          if (!matched) continue;
          const pseudoMatch = part.match(PSEUDO_RE);
          const pseudoSuffix = pseudoMatch ? pseudoMatch.join('') : '';
          if (/placeholder/i.test(pseudoSuffix) && pair.orig.tagName !== 'INPUT' && pair.orig.tagName !== 'TEXTAREA') continue;
          const scopedSelector = `[data-ug="${pair.index}"]${pseudoSuffix}`;
          const cssText = item.rule.style?.cssText?.trim();
          if (!cssText) continue;
          const key = `${item.media}|${scopedSelector}|${cssText}`;
          if (seen.has(key)) continue;
          seen.add(key);
          states.push({ media: item.media, selector: scopedSelector, body: cssText });
        }
      }
    }
    return states;
  }

  function extractInlineStyleDiff(orig, win, isRoot) {
    const cs = win.getComputedStyle(orig);
    const decls = {};
    const tag = orig.tagName.toLowerCase();
    const isSvgChild = SVG_CHILD_TAGS.has(tag);
    const hasDirectText = Array.from(orig.childNodes || []).some((n) => n.nodeType === 3 && Boolean((n.nodeValue ?? n.textContent)?.trim()));
    const textColor = cs.getPropertyValue('color');
    const transitionDuration = cs.getPropertyValue('transition-duration');
    const outlineStyle = cs.getPropertyValue('outline-style');

    for (const prop of CURATED_PROPERTIES) {
      if (isSvgChild && !SVG_ALLOWED_PROPS.has(prop)) continue;
      let val = cs.getPropertyValue(prop);
      if (!val) continue;
      val = val.trim();
      if (!val) continue;

      if (prop === 'display' && isSvgChild && val === 'inline') continue;
      const base = DEFAULT_BASELINE[prop];
      if (base !== undefined && val === base && !(isRoot && prop === 'display')) continue;
      if ((prop === 'min-width' || prop === 'min-height') && val === '0px') continue;
      if ((prop === 'overflow-x' || prop === 'overflow-y') && val === cs.getPropertyValue('overflow')) continue;
      if ((prop === 'width' || prop === 'height') && val === 'auto') continue;
      if (prop === 'box-sizing' && val === 'content-box') continue;
      if (prop === '-webkit-text-fill-color' && val === textColor) continue;
      if (prop === 'text-decoration' && val.startsWith('none')) continue;
      if (prop === 'font-family' && /^(serif|sans-serif|monospace)$/i.test(val) && (tag === 'svg' || (!hasDirectText && tag !== 'input' && tag !== 'textarea' && tag !== 'select'))) continue;
      if (prop === 'transition' && (val === 'all' || val === 'none' || val === 'all 0s ease 0s' || val === 'none 0s ease 0s' || val.startsWith('all 0s') || transitionDuration === '0s')) continue;
      if (prop === 'animation' && (val.startsWith('none ') || val === 'none')) continue;
      if (prop === 'transform-origin' && cs.getPropertyValue('transform') === 'none') continue;
      if ((prop === 'outline' || prop === 'outline-offset') && (outlineStyle === 'none' || val.includes('none') || val.startsWith('0px'))) continue;
      if (prop.startsWith('border-') && prop.endsWith('-color') && cs.getPropertyValue(prop.replace('-color', '-style')) === 'none') continue;
      if (['flex', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-self', 'order'].includes(prop)) {
        const parentDisplay = orig.parentElement ? win.getComputedStyle(orig.parentElement).display : '';
        if (!['flex', 'inline-flex', 'grid', 'inline-grid'].includes(parentDisplay)) continue;
      }
      if ((prop === 'flex-grow' || prop === 'flex-shrink' || prop === 'flex-basis') && decls.flex) continue;
      if (['flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'row-gap', 'column-gap', 'place-items', 'place-content'].includes(prop) &&
          !['flex', 'inline-flex', 'grid', 'inline-grid'].includes(cs.getPropertyValue('display'))) {
        continue;
      }
      if (prop === 'place-items' && decls['align-items'] && val.endsWith(' normal')) continue;
      if (prop === 'place-content' && decls['align-content'] && val.endsWith(' normal')) continue;
      if (prop.startsWith('grid-') && !['grid', 'inline-grid'].includes(cs.getPropertyValue('display'))) continue;
      if ((prop === 'fill' || prop === 'stroke' || prop === 'stroke-width') && !orig.closest?.('svg') && tag !== 'svg') continue;
      if ((prop === 'stroke' || prop === 'stroke-width') && cs.getPropertyValue('stroke') === 'none') continue;
      if (prop === 'object-fit' && tag !== 'img' && tag !== 'video') continue;
      if (prop === 'list-style' && tag !== 'ul' && tag !== 'ol' && tag !== 'li') continue;
      if (prop === 'cursor' && val === 'auto') continue;
      if ((prop === 'z-index' || prop === 'inset') && cs.getPropertyValue('position') === 'static') continue;
      if (!isRoot && (prop === 'width' || prop === 'height') && tag !== 'svg' && tag !== 'img' && tag !== 'button') {
        if (val.endsWith('px') && cs.getPropertyValue('display') === 'inline') continue;
      }

      decls[prop] = normalizeCSSColors(val);
    }

    const collapsed = {};
    const skip = new Set();

    if (decls['margin-top'] || decls['margin-right'] || decls['margin-bottom'] || decls['margin-left']) {
      const m = formatSpacingBox(
        decls['margin-top'] || '0px',
        decls['margin-right'] || '0px',
        decls['margin-bottom'] || '0px',
        decls['margin-left'] || '0px'
      );
      if (m !== '0px' && !isRoot) collapsed.margin = m;
      skip.add('margin-top'); skip.add('margin-right'); skip.add('margin-bottom'); skip.add('margin-left');
    }

    if (decls['padding-top'] || decls['padding-right'] || decls['padding-bottom'] || decls['padding-left']) {
      const p = formatSpacingBox(
        decls['padding-top'] || '0px',
        decls['padding-right'] || '0px',
        decls['padding-bottom'] || '0px',
        decls['padding-left'] || '0px'
      );
      if (p !== '0px') collapsed.padding = p;
      skip.add('padding-top'); skip.add('padding-right'); skip.add('padding-bottom'); skip.add('padding-left');
    }

    const rTL = decls['border-top-left-radius'] || '0px';
    const rTR = decls['border-top-right-radius'] || '0px';
    const rBR = decls['border-bottom-right-radius'] || '0px';
    const rBL = decls['border-bottom-left-radius'] || '0px';
    if (rTL !== '0px' || rTR !== '0px' || rBR !== '0px' || rBL !== '0px') {
      collapsed['border-radius'] = formatSpacingBox(rTL, rTR, rBR, rBL);
    }
    skip.add('border-top-left-radius'); skip.add('border-top-right-radius');
    skip.add('border-bottom-right-radius'); skip.add('border-bottom-left-radius');

    const bSides = ['top', 'right', 'bottom', 'left'];
    const borderParts = bSides.map((s) => ({
      w: decls[`border-${s}-width`] || '0px',
      st: decls[`border-${s}-style`] || 'none',
      c: decls[`border-${s}-color`] || 'currentcolor'
    }));
    const activeBorders = borderParts.filter((b) => b.w !== '0px' && b.st !== 'none');
    if (activeBorders.length === 4 && activeBorders.every((b) => b.w === activeBorders[0].w && b.st === activeBorders[0].st && b.c === activeBorders[0].c)) {
      collapsed.border = `${activeBorders[0].w} ${activeBorders[0].st} ${activeBorders[0].c}`;
    } else if (activeBorders.length > 0) {
      bSides.forEach((s, i) => {
        const b = borderParts[i];
        if (b.w !== '0px' && b.st !== 'none') collapsed[`border-${s}`] = `${b.w} ${b.st} ${b.c}`;
      });
    }
    for (const s of bSides) {
      skip.add(`border-${s}-width`); skip.add(`border-${s}-style`); skip.add(`border-${s}-color`);
    }

    for (const [prop, val] of Object.entries(decls)) {
      if (skip.has(prop)) continue;
      if (prop === 'animation-name') continue;
      collapsed[prop] = val;
    }

    const animRaw = cs.getPropertyValue('animation-name') || '';
    const animationNames = animRaw.split(',').map((s) => s.trim()).filter((n) => n && n !== 'none');
    return { collapsed, animationNames, fontFamily: cs.getPropertyValue('font-family') || '' };
  }

  function formatHTML(node, indent = 0) {
    const pad = '  '.repeat(indent);
    if (node.nodeType === 3) {
      const txt = node.nodeValue.replace(/\s+/g, ' ').trim();
      return txt ? `${pad}${txt}` : '';
    }
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    const attrs = Array.from(node.attributes || [])
      .map((a) => (a.value === '' ? a.name : `${a.name}="${a.value.replace(/"/g, '&quot;')}"`))
      .join(' ');
    const open = attrs ? `<${tag} ${attrs}>` : `<${tag}>`;
    const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
    if (voidTags.has(tag)) return `${pad}${open}`;

    const children = Array.from(node.childNodes || []).map((c) => formatHTML(c, indent + 1)).filter(Boolean);
    if (children.length === 0) return `${pad}${open}</${tag}>`;
    if (children.length === 1 && !children[0].includes('\n') && children[0].trim().length < 70) {
      return `${pad}${open}${children[0].trim()}</${tag}>`;
    }
    return `${pad}${open}\n${children.join('\n')}\n${pad}</${tag}>`;
  }

  function pxToTwSpacing(pxStr) {
    if (!pxStr || pxStr === '0px') return '0';
    const m = String(pxStr).trim().match(/^(-?[\d.]+)px$/);
    if (!m) return `[${pxStr}]`;
    const px = Number(m[1]);
    const scale = {
      0: '0', 1: 'px', 2: '0.5', 4: '1', 6: '1.5', 8: '2', 10: '2.5', 12: '3',
      14: '3.5', 16: '4', 20: '5', 24: '6', 28: '7', 32: '8', 36: '9', 40: '10',
      44: '11', 48: '12', 56: '14', 64: '16', 80: '20', 96: '24'
    };
    const abs = Math.abs(px);
    if (scale[abs] !== undefined) return px < 0 ? `-${scale[abs]}` : scale[abs];
    if (abs % 4 === 0 && abs <= 256) return `${px < 0 ? '-' : ''}${abs / 4}`;
    return `[${Math.round(px * 100) / 100}px]`;
  }

  function pxToTwRadius(val) {
    if (!val || val === '0px') return '';
    if (val === '9999px' || val === '50%') return 'rounded-full';
    const map = { '2px': 'rounded-sm', '4px': 'rounded', '6px': 'rounded-md', '8px': 'rounded-lg', '12px': 'rounded-xl', '16px': 'rounded-2xl', '24px': 'rounded-3xl' };
    return map[val] || `rounded-[${val.replace(/\s+/g, '_')}]`;
  }

  function styleMapToTailwindClasses(styles) {
    const cls = [];
    const disp = styles.display;
    if (disp === 'flex') cls.push('flex');
    else if (disp === 'inline-flex') cls.push('inline-flex');
    else if (disp === 'grid') cls.push('grid');
    else if (disp === 'inline-grid') cls.push('inline-grid');
    else if (disp === 'inline-block') cls.push('inline-block');
    else if (disp === 'none') cls.push('hidden');

    if (styles.position && styles.position !== 'static') cls.push(styles.position);
    if (styles['flex-direction'] === 'column') cls.push('flex-col');
    if (styles['flex-wrap'] === 'wrap') cls.push('flex-wrap');

    const jcMap = { center: 'justify-center', 'space-between': 'justify-between', 'space-around': 'justify-around', 'flex-end': 'justify-end' };
    if (jcMap[styles['justify-content']]) cls.push(jcMap[styles['justify-content']]);

    const aiMap = { center: 'items-center', 'flex-start': 'items-start', 'flex-end': 'items-end', baseline: 'items-baseline' };
    if (aiMap[styles['align-items']]) cls.push(aiMap[styles['align-items']]);

    if (styles.gap && styles.gap !== 'normal' && styles.gap !== '0px') {
      cls.push(`gap-${pxToTwSpacing(styles.gap)}`);
    }

    if (styles.padding) {
      const pParts = styles.padding.split(/\s+/);
      if (pParts.length === 1) cls.push(`p-${pxToTwSpacing(pParts[0])}`);
      else if (pParts.length === 2) {
        if (pParts[0] !== '0px') cls.push(`py-${pxToTwSpacing(pParts[0])}`);
        if (pParts[1] !== '0px') cls.push(`px-${pxToTwSpacing(pParts[1])}`);
      } else if (pParts.length === 4) {
        if (pParts[0] !== '0px') cls.push(`pt-${pxToTwSpacing(pParts[0])}`);
        if (pParts[1] !== '0px') cls.push(`pr-${pxToTwSpacing(pParts[1])}`);
        if (pParts[2] !== '0px') cls.push(`pb-${pxToTwSpacing(pParts[2])}`);
        if (pParts[3] !== '0px') cls.push(`pl-${pxToTwSpacing(pParts[3])}`);
      }
    }

    if (styles.margin) {
      const mParts = styles.margin.split(/\s+/);
      if (mParts.length === 1) cls.push(`m-${pxToTwSpacing(mParts[0])}`);
      else if (mParts.length === 2) {
        if (mParts[0] !== '0px') cls.push(`my-${pxToTwSpacing(mParts[0])}`);
        if (mParts[1] !== '0px') cls.push(`mx-${pxToTwSpacing(mParts[1])}`);
      }
    }

    if (styles.width && styles.width !== 'auto') cls.push(`w-[${styles.width}]`);
    if (styles.height && styles.height !== 'auto') cls.push(`h-[${styles.height}]`);
    if (styles['max-width'] && styles['max-width'] !== 'none') cls.push(`max-w-[${styles['max-width']}]`);

    if (styles['font-size']) cls.push(`text-[${styles['font-size']}]`);
    const fw = Number(styles['font-weight']);
    if (fw === 500) cls.push('font-medium');
    else if (fw === 600) cls.push('font-semibold');
    else if (fw >= 700) cls.push('font-bold');
    else if (fw === 300) cls.push('font-light');

    if (styles['text-align'] === 'center') cls.push('text-center');
    else if (styles['text-align'] === 'right') cls.push('text-right');

    if (styles.color) cls.push(`text-[${styles.color.replace(/\s+/g, '')}]`);
    if (styles['background-color'] && styles['background-color'] !== 'transparent') {
      cls.push(`bg-[${styles['background-color'].replace(/\s+/g, '')}]`);
    }
    if (styles['background-image'] && styles['background-image'] !== 'none') {
      cls.push(`[background-image:${styles['background-image'].replace(/\s+/g, '_')}]`);
    }

    if (styles['border-radius']) {
      const r = pxToTwRadius(styles['border-radius']);
      if (r) cls.push(r);
    }

    if (styles.border) {
      const bm = styles.border.match(/^([^\s]+)\s+([^\s]+)\s+(.+)$/);
      if (bm) {
        cls.push(bm[1] === '1px' ? 'border' : `border-[${bm[1]}]`);
        cls.push(`border-[${bm[3].replace(/\s+/g, '')}]`);
      }
    }

    if (styles['box-shadow'] && styles['box-shadow'] !== 'none') {
      cls.push(`[box-shadow:${styles['box-shadow'].replace(/\s+/g, '_')}]`);
    }
    if (styles.opacity && styles.opacity !== '1') {
      cls.push(`opacity-[${styles.opacity}]`);
    }
    if (styles.overflow && styles.overflow !== 'visible') {
      cls.push(`overflow-${styles.overflow}`);
    }
    if (styles.cursor === 'pointer') cls.push('cursor-pointer');
    if (styles.transition) cls.push('transition-all');

    return Array.from(new Set(cls)).join(' ');
  }

  function extractComponent(rootEl, options = {}) {
    if (!rootEl || rootEl.nodeType !== 1) {
      throw new Error('extractComponent requires a valid DOM element.');
    }

    const doc = options.doc || rootEl.ownerDocument || globalScope.document;
    const opts = {
      includeAnimations: options.includeAnimations !== false,
      includeFonts: options.includeFonts !== false,
      includeTokens: options.includeTokens !== false,
      doc,
      baseHref: options.baseHref || doc?.location?.href || 'https://example.com'
    };

    const win = doc?.defaultView || globalScope;
    const meta = summarizeElement(rootEl, doc);
    const sourceBg = findEffectiveBackground(rootEl, doc);

    const { cloneRoot, pairs, truncated } = collectPairs(rootEl, doc, opts.baseHref);
    const { matchingRules, keyframesMap, fontFaces, customVars } = collectAccessibleRules(doc);

    const scopedCssBlocks = [];
    const usedAnimations = new Set();
    const usedFonts = new Set();
    const colorCounts = new Map();
    const radiiSet = new Set();
    const shadowsSet = new Set();

    const twRoot = cloneRoot.cloneNode(true);
    const twPairs = [];
    (function mapTw(cNode, tNode) {
      if (!cNode || !tNode || cNode.nodeType !== 1 || tNode.nodeType !== 1) return;
      twPairs.push({ clone: cNode, tw: tNode });
      const cc = Array.from(cNode.children || []);
      const tc = Array.from(tNode.children || []);
      for (let i = 0; i < cc.length && i < tc.length; i++) mapTw(cc[i], tc[i]);
    })(cloneRoot, twRoot);

    for (let i = 0; i < pairs.length; i++) {
      const { index, orig, clone } = pairs[i];
      clone.setAttribute('data-ug', String(index));

      const { collapsed, animationNames, fontFamily } = extractInlineStyleDiff(orig, win, i === 0);
      for (const anim of animationNames) usedAnimations.add(anim);
      if (fontFamily) {
        fontFamily.split(',').forEach((f) => {
          const clean = f.replace(/['"]/g, '').trim();
          if (clean && !['sans-serif', 'serif', 'monospace', 'system-ui', 'ui-sans-serif', 'inherit'].includes(clean.toLowerCase())) {
            usedFonts.add(clean);
          }
        });
      }

      for (const prop of ['color', 'background-color', 'border']) {
        if (collapsed[prop]) {
          const matches = collapsed[prop].match(/#[0-9a-f]{3,8}|rgba?\([^)]+\)/gi) || [];
          for (const m of matches) {
            const hex = rgbToHex(m);
            if (hex && hex !== 'transparent') colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
          }
        }
      }
      if (collapsed['border-radius'] && collapsed['border-radius'] !== '0px') radiiSet.add(collapsed['border-radius']);
      if (collapsed['box-shadow'] && collapsed['box-shadow'] !== 'none') shadowsSet.add(collapsed['box-shadow']);

      const declLines = Object.entries(collapsed).map(([k, v]) => `  ${k}: ${v};`);
      if (declLines.length > 0) {
        scopedCssBlocks.push(`[data-ug="${index}"] {\n${declLines.join('\n')}\n}`);
      }

      const twEntry = twPairs[i];
      if (twEntry) {
        twEntry.tw.removeAttribute('data-ug');
        const twCls = styleMapToTailwindClasses(collapsed);
        if (twCls) twEntry.tw.setAttribute('class', twCls);
        else twEntry.tw.removeAttribute('class');
      }
    }

    const interactiveStates = findInteractiveRulesForPairs(pairs, matchingRules);
    const stateBlocks = interactiveStates.map((st) => {
      const ruleText = `${st.selector} {\n  ${st.body}\n}`;
      return st.media ? `@media ${st.media} {\n${ruleText}\n}` : ruleText;
    });

    const fontLinks = [];
    if (opts.includeFonts && doc?.querySelectorAll) {
      for (const link of Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'))) {
        const href = link.getAttribute('href') || '';
        if (/fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net|api\.fontshare\.com/i.test(href)) {
          fontLinks.push(resolveUrl(href, opts.baseHref));
        }
      }
    }

    const matchingFontFaces = opts.includeFonts
      ? fontFaces.filter((ff) => !ff.family || usedFonts.has(ff.family)).map((ff) => ff.cssText)
      : [];

    const matchingKeyframes = [];
    if (opts.includeAnimations) {
      for (const animName of usedAnimations) {
        if (keyframesMap.has(animName)) {
          matchingKeyframes.push(keyframesMap.get(animName));
        }
      }
    }

    const svgs = [];
    const svgCandidates = [];
    if (cloneRoot.tagName?.toLowerCase() === 'svg') svgCandidates.push(cloneRoot);
    if (cloneRoot.querySelectorAll) {
      svgCandidates.push(...Array.from(cloneRoot.querySelectorAll('svg')));
    }
    for (const svgEl of svgCandidates) {
      const cleanSvg = svgEl.cloneNode(true);
      cleanSvg.removeAttribute('data-ug');
      cleanSvg.querySelectorAll?.('[data-ug]').forEach((n) => n.removeAttribute('data-ug'));
      svgs.push(formatHTML(cleanSvg, 0));
    }

    const htmlCode = formatHTML(cloneRoot, 0);
    const tailwindHtml = formatHTML(twRoot, 0);

    const cssSections = [];
    if (matchingFontFaces.length > 0) cssSections.push(`/* Fonts */\n${matchingFontFaces.join('\n\n')}`);
    if (opts.includeTokens && customVars.size > 0) {
      const usedVars = [];
      const combinedCss = scopedCssBlocks.join('\n') + stateBlocks.join('\n');
      for (const [k, v] of customVars.entries()) {
        if (combinedCss.includes(k)) usedVars.push(`  ${k}: ${v};`);
      }
      if (usedVars.length > 0) cssSections.push(`:root {\n${usedVars.join('\n')}\n}`);
    }
    if (scopedCssBlocks.length > 0) cssSections.push(`/* Component Styles */\n${scopedCssBlocks.join('\n\n')}`);
    if (stateBlocks.length > 0) cssSections.push(`/* Hover, Focus & Pseudo States */\n${stateBlocks.join('\n\n')}`);
    if (matchingKeyframes.length > 0) cssSections.push(`/* Keyframe Animations */\n${matchingKeyframes.join('\n\n')}`);

    const cssCode = cssSections.join('\n\n');
    const fontHeadLinks = fontLinks.map((u) => `<link rel="stylesheet" href="${u.replace(/"/g, '&quot;')}">`).join('\n');
    const standaloneHtmlCss = `${fontHeadLinks ? fontHeadLinks + '\n' : ''}<style>\n${cssCode}\n</style>\n\n${htmlCode}`.trim();

    const colors = Array.from(colorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([hex, count]) => ({ hex, count }));
    const fonts = Array.from(usedFonts);
    const radii = Array.from(radiiSet);
    const shadows = Array.from(shadowsSet);
    const animations = Array.from(usedAnimations);

    const aiSpecLines = [
      `# UI Component Spec (${meta.label})`,
      `- **Element:** \`<${meta.tag}>\` (${meta.width}x${meta.height}px)`,
      `- **Fonts:** ${fonts.length ? fonts.join(', ') : (meta.font || 'system-ui')}`,
      fontLinks.length ? `- **Font Links:** ${fontLinks.join(' | ')}` : null,
      colors.length ? `- **Colors:** ${colors.map((c) => c.hex).join(', ')}` : null,
      radii.length ? `- **Border Radii:** ${radii.join(', ')}` : null,
      shadows.length ? `- **Shadows:** ${shadows.join(' | ')}` : null,
      animations.length ? `- **Animations:** ${animations.join(', ')}` : null,
      svgs.length ? `- **Inline SVGs:** ${svgs.length}` : null,
      '',
      '## Tailwind Markup',
      '```html',
      tailwindHtml,
      '```',
      '',
      '## Scoped CSS',
      '```css',
      cssCode,
      '```'
    ].filter((line) => line !== null);

    function buildPreviewDoc(theme = 'source', options = {}) {
      const bgMap = {
        source: sourceBg,
        dark: '#090909',
        light: '#f8fafc',
        checker: '#141519'
      };
      const bg = bgMap[theme] || sourceBg;
      const isLightBg = theme === 'light' || (theme === 'source' && colorLuminance(bg) > 0.55);
      const checkerCss = theme === 'checker'
        ? 'background-image: linear-gradient(45deg, #1d1f26 25%, transparent 25%), linear-gradient(-45deg, #1d1f26 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1d1f26 75%), linear-gradient(-45deg, transparent 75%, #1d1f26 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0;'
        : '';

      const rawScale = Number(options?.scale);
      const scale = Number.isFinite(rawScale) && rawScale > 0 && rawScale < 1 ? rawScale : 1;
      const natW = Number(options?.naturalWidth) || meta.width || 0;
      const natH = Number(options?.naturalHeight) || meta.height || 0;
      const scaled = scale < 0.999 && natW > 0 && natH > 0;
      const boxCss = scaled
        ? `width: ${Math.ceil(natW * scale)}px; height: ${Math.ceil(natH * scale)}px; flex: none;`
        : 'max-width: 100%;';
      const stageCss = scaled
        ? `width: ${natW}px; height: ${natH}px; transform: scale(${scale}); transform-origin: top left;`
        : 'max-width: 100%;';

      return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
${fontHeadLinks}
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html {
    height: 100%;
    color-scheme: ${isLightBg ? 'light' : 'dark'};
    scrollbar-width: thin;
    scrollbar-color: ${isLightBg ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.22)'} transparent;
  }
  body {
    margin: 0;
    min-height: 100%;
    padding: 14px;
    background-color: ${bg};
    ${checkerCss}
    display: flex;
    font-family: system-ui, -apple-system, sans-serif;
  }
  .ug-scale-box {
    margin: auto;
    ${boxCss}
  }
  .ug-stage {
    ${stageCss}
  }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: ${isLightBg ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.22)'};
    border-radius: 999px;
  }
</style>
<style>
${cssCode}
</style>
</head>
<body>
  <div class="ug-scale-box"><div class="ug-stage">${htmlCode}</div></div>
</body>
</html>`;
    }

    return {
      meta,
      sourceBg,
      truncated,
      htmlCode,
      cssCode,
      standaloneHtmlCss,
      tailwindHtml,
      aiSpec: aiSpecLines.join('\n'),
      tokens: { colors, fonts, radii, shadows, animations, fontLinks },
      svgs,
      buildPreviewDoc
    };
  }

  const api = {
    isUIGrabNode,
    rgbToHex,
    summarizeElement,
    findEffectiveBackground,
    styleMapToTailwindClasses,
    extractComponent
  };

  globalScope.__UIGRAB_EXTRACTOR__ = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
