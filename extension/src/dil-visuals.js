(function attachDilVisuals(root) {
  'use strict';

  const api = root.GptExporter || (root.GptExporter = {});
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_NODES = 1600;
  const MAX_DEPTH = 36;
  const MAX_TEXT = 96 * 1024;
  const MAX_SVG_ATTRIBUTE = 12000;
  const MAX_SVG_IMAGES = 16;
  const MAX_SVG_PIXELS = 8 * 1024 * 1024;
  const HTML_TAGS = new Map(Object.entries({
    card: 'div', box: 'div', row: 'div', col: 'div', column: 'div', grid: 'div',
    'grid-item': 'div', compare: 'div', title: 'div', caption: 'div', text: 'span',
    label: 'span', strong: 'strong', bold: 'strong', italic: 'em', em: 'em', code: 'code',
    blockquote: 'blockquote', spacer: 'span', divider: 'hr', list: 'ul', 'list-item': 'li',
    table: 'table', 'table-row': 'tr', 'table-cell': 'td', math: 'span', icon: 'span',
    badge: 'span', heading: 'div', stack: 'div', div: 'div', section: 'section', p: 'p', span: 'span'
  }));
  const SVG_TAGS = new Set([
    'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline',
    'text', 'tspan', 'title', 'desc', 'defs', 'marker'
  ]);
  const SVG_ATTRIBUTES = new Map([
    ...'id viewBox preserveAspectRatio x y x1 y1 x2 y2 cx cy r rx ry dx dy width height d points transform fill stroke opacity refX refY markerWidth markerHeight markerUnits orient'.split(' ').map(
      (name) => [name, name]
    ),
    ...'fillOpacity fillRule strokeOpacity strokeWidth strokeLinecap strokeLinejoin strokeMiterlimit strokeDasharray strokeDashoffset textAnchor dominantBaseline alignmentBaseline fontSize fontWeight fontStyle letterSpacing markerStart markerMid markerEnd'.split(' ').map(
      (name) => [name, name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())]
    )
  ]);
  const COLOR_TOKENS = new Map(Object.entries({
    primary: '#17212e', secondary: '#475569', tertiary: '#607087',
    surface: '#ffffff', 'surface-secondary': '#f4f6f9', 'surface-tertiary': '#e8edf3',
    accent: '#2563eb', success: '#137641', warning: '#a65b10', danger: '#b42318',
    error: '#b42318', info: '#175db2', transparent: 'transparent', black: '#000000',
    white: '#ffffff', gray: '#64748b', red: '#b42318', green: '#137641', blue: '#2563eb'
  }));
  const TEXT_SIZES = new Map(Object.entries({ xs: 12, sm: 13, md: 15, lg: 18, xl: 21, '2xl': 24 }));
  const RADII = new Map(Object.entries({ none: 0, sm: 4, md: 8, lg: 12, xl: 16, full: 64 }));
  const WEIGHTS = new Map(Object.entries({ normal: 400, medium: 500, semibold: 600, bold: 700 }));
  const ALIGN = new Map(Object.entries({ start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch' }));
  const JUSTIFY = new Map([...ALIGN, ['between', 'space-between'], ['around', 'space-around']]);
  const ICONS = new Map(Object.entries({
    'arrow-down': '\u2193', 'arrow-up': '\u2191', 'arrow-left': '\u2190', 'arrow-right': '\u2192',
    check: '\u2713', x: '\u00d7'
  }));
  const CSS_LENGTH = /^(?:\d{1,4}(?:\.\d{1,3})?|\.\d{1,3})(?:px|%|rem|em|ch|fr)?$/i;
  const CSS_COLOR = /^(?:[a-z]{1,24}|#[\da-f]{3,8}|(?:rgba?|hsla?)\([\d.,%/ +\-]+\))$/i;
  const CSS_COLUMNS = /^(?:(?:\d{1,4}(?:\.\d{1,3})?(?:px|%|rem|em|ch|fr)|auto)(?: +|$)){1,8}$/i;
  const CSS_REPEAT = /^repeat\([1-8],\s*(?:minmax\(0,\s*1fr\)|1fr|minmax\(0px,\s*1fr\))\)$/i;

  function number(value) {
    if (typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value)) value = Number(value);
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function color(value) {
    if (typeof value !== 'string') return '';
    const name = value.trim().toLowerCase();
    if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(name)) return name;
    return COLOR_TOKENS.get(name) || (CSS_COLOR.test(name) ? name : '');
  }

  function cssColor(value) {
    return typeof value === 'string' && CSS_COLOR.test(value.trim()) ? value.trim() : '';
  }

  function dimension(value) {
    if (typeof value === 'string' && /^\d{1,3}(?:\.\d+)?%$/.test(value)) {
      return clamp(parseFloat(value), 0, 100) + '%';
    }
    if (typeof value === 'string' && value.endsWith('px')) value = value.slice(0, -2);
    const size = number(value);
    return size === null ? '' : clamp(size, 0, 1200) + 'px';
  }

  function applyStyle(element, type, props) {
    const { style } = element;
    const row = type === 'row';
    const layout = row || ['box', 'card', 'col', 'column', 'grid', 'compare', 'grid-item'].includes(type);
    if (layout) {
      for (const key of ['gap', 'padding']) {
        const units = number(props[key]);
        if (units !== null) style[key] = clamp(units * 4, 0, 48) + 'px';
      }
      for (const key of ['width', 'height', 'minWidth', 'maxWidth', 'minHeight']) {
        const length = dimension(props[key]);
        if (length) style[key] = length;
      }
      const flex = number(props.flex);
      if (flex !== null) style.flex = clamp(flex, 0, 12) + ' 1 0%';
      if (row && props.wrap === true) style.flexWrap = 'wrap';
      if (ALIGN.has(props.align)) style.alignItems = ALIGN.get(props.align);
      if (JUSTIFY.has(props.justify)) style.justifyContent = JUSTIFY.get(props.justify);
      if (RADII.has(props.radius)) style.borderRadius = RADII.get(props.radius) + 'px';
      if (props.border === false) style.borderWidth = '0';
      if (props.border === true || (props.border && typeof props.border === 'object')) {
        style.borderStyle = 'solid';
        style.borderColor = color(props.border.color) || '#cbd5e1';
        style.borderWidth = clamp(number(props.border.size) ?? 1, 0, 6) + 'px';
      }
    }
    const foreground = color(props.color);
    const background = color(props.backgroundColor ?? props.background);
    if (foreground) style.color = foreground;
    if (background) style.backgroundColor = background;
    if (TEXT_SIZES.has(props.size)) style.fontSize = TEXT_SIZES.get(props.size) + 'px';
    if (WEIGHTS.has(props.weight)) style.fontWeight = WEIGHTS.get(props.weight);
    if (props.lineThrough === true) style.textDecoration = 'line-through';
    if (props.align === 'center' || props.align === 'start' || props.align === 'end') {
      if (!row) style.textAlign = props.align;
    }
    if (props.selected === true) element.classList.add('ge-dil-selected');
    const css = props.style;
    if (!css || typeof css !== 'object') return;
    for (const key of ['width', 'minWidth', 'maxWidth', 'height', 'minHeight', 'maxHeight', 'fontSize', 'lineHeight', 'flexBasis']) {
      const value = css[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        style[key] = clamp(value, 0, 1200) + (key === 'lineHeight' ? '' : 'px');
      } else if (typeof value === 'string' && CSS_LENGTH.test(value)) style[key] = value;
    }
    for (const key of ['gap', 'padding', 'borderWidth', 'borderRadius']) {
      const values = typeof css[key] === 'string' ? css[key].trim().split(/\s+/) : [css[key]];
      if (values.length <= 4 && values.every(value => CSS_LENGTH.test(value))) {
        style[key] = values.map(value => typeof value === 'number' ? clamp(value, 0, 1200) + 'px' : value).join(' ');
      }
    }
    for (const key of ['color', 'borderColor']) {
      const paint = cssColor(css[key]);
      if (paint) style[key] = paint;
    }
    const paint = cssColor(css.backgroundColor ?? css.background);
    if (paint) style.backgroundColor = paint;
    if (typeof css.border === 'string') {
      const border = /^(\d{1,2}px) (solid|dashed|dotted) (.+)$/.exec(css.border);
      if (border && cssColor(border[3])) style.border = [border[1], border[2], cssColor(border[3])].join(' ');
    }
    const options = {
      display: ['block', 'inline-block', 'flex', 'inline-flex', 'grid'],
      flexDirection: ['row', 'column', 'row-reverse', 'column-reverse'],
      flexWrap: ['wrap', 'nowrap', 'wrap-reverse'],
      alignItems: ['start', 'center', 'end', 'flex-start', 'flex-end', 'stretch', 'baseline'],
      justifyContent: ['start', 'center', 'end', 'flex-start', 'flex-end', 'space-between', 'space-around', 'space-evenly'],
      textAlign: ['left', 'center', 'right', 'start', 'end'],
      textDecoration: ['none', 'underline', 'line-through']
    };
    for (const [key, allowed] of Object.entries(options)) {
      if (allowed.includes(css[key])) style[key] = css[key];
    }
    for (const key of ['flexGrow', 'flexShrink', 'fontWeight']) {
      const value = number(css[key]);
      if (value !== null) style[key] = String(clamp(value, 0, key === 'fontWeight' ? 1000 : 100));
    }
    if (WEIGHTS.has(css.fontWeight)) style.fontWeight = String(WEIGHTS.get(css.fontWeight));
    if (typeof css.flex === 'string' && /^(?:none|auto|\d{1,2}(?:\.\d{1,3})?(?: +\d{1,2} +(?:0|\d{1,3}(?:%|px)))?)$/.test(css.flex)) {
      style.flex = css.flex;
    } else if (typeof css.flex === 'number' && Number.isFinite(css.flex)) {
      style.flex = String(clamp(css.flex, 0, 100));
    }
    if (typeof css.gridTemplateColumns === 'string' && css.gridTemplateColumns.length <= 128 &&
        (CSS_COLUMNS.test(css.gridTemplateColumns) || CSS_REPEAT.test(css.gridTemplateColumns))) {
      style.gridTemplateColumns = css.gridTemplateColumns;
    }
  }

  function svgAttribute(name, value) {
    if (typeof value === 'number') return Number.isFinite(value) && Math.abs(value) <= 1e7 ? String(value) : '';
    if (typeof value !== 'string' || !value.length || value.length > MAX_SVG_ATTRIBUTE) return '';
    if (name === 'id') return /^[A-Za-z_][\w.:-]{0,100}$/.test(value) ? value : '';
    if (['marker-start', 'marker-mid', 'marker-end'].includes(name)) {
      return /^(?:none|url\(#[A-Za-z_][\w.:-]{0,100}\))$/.test(value) ? value : '';
    }
    if (name === 'fill' || name === 'stroke') {
      const paint = value.trim().toLowerCase();
      return /^(?:[a-z]{1,24}|#[\da-f]{3,8}|(?:rgba?|hsla?)\([\d.,%\s]+\))$/.test(paint) ? paint : '';
    }
    return /^[a-z\d\-+.,%()\s]+$/i.test(value) ? value : '';
  }

  function createDilVisual(node, document, { parseSvg } = {}) {
    if (!document?.createElement) return null;
    let remainingNodes = MAX_NODES;
    let remainingText = MAX_TEXT;
    let remainingImages = MAX_SVG_IMAGES;
    let remainingPixels = MAX_SVG_PIXELS;

    function textValue(value) {
      if ((typeof value !== 'string' && !Number.isFinite(value)) || remainingText <= 0) return '';
      const bounded = String(value).slice(0, remainingText);
      const text = api.stripCitationTokens?.(bounded, 'assistant') ?? bounded;
      remainingText -= bounded.length;
      return text;
    }

    function append(parent, value, depth, inSvg = false) {
      if (depth > MAX_DEPTH || remainingNodes-- <= 0 || value == null || typeof value === 'boolean') return;
      if (Array.isArray(value)) {
        for (let index = 0; index < value.length && remainingNodes > 0; index++) {
          append(parent, value[index], depth + 1, inSvg);
        }
        return;
      }
      if (typeof value !== 'object') {
        const text = textValue(value);
        if (text) parent.append(document.createTextNode(text));
        return;
      }
      const { type, children } = value;
      const props = value.props && typeof value.props === 'object' ? value.props : {};
      if (props.hidden === true || props.style?.display === 'none') return;
      if (type === 'fragment' || type === 'Fragment' || type === 'pressable') {
        append(parent, children, depth + 1, inSvg);
      } else if (inSvg) {
        if (type !== 'svg' && SVG_TAGS.has(type)) parent.append(buildSvg(value, depth));
      } else if (type === 'svg') {
        const image = svgImage(value, depth);
        if (image) parent.append(image);
      } else if (['slider', 'progress', 'progress-bar'].includes(type)) {
        const isSlider = type === 'slider';
        const min = number(props.min) ?? 0;
        const max = number(props.max) ?? (type === 'progress' ? 1 : 100);
        const current = number(props.value ?? props.defaultValue);
        const range = max - min;
        if (current === null || range <= 0 || !Number.isFinite(range)) return;
        const progress = clamp((clamp(current, min, max) - min) / range * 100, 0, 100);
        const slider = document.createElement('div');
        slider.className = isSlider ? 'ge-dil-slider' : 'ge-dil-slider ge-dil-progress';
        applyStyle(slider, type, props);
        slider.setAttribute('role', 'img');
        slider.setAttribute('aria-label', [current, min, max].join(' / '));
        const track = document.createElement('div');
        track.className = 'ge-dil-slider-track';
        const fill = document.createElement('div');
        fill.className = 'ge-dil-slider-fill';
        fill.style.width = progress + '%';
        track.append(fill);
        slider.append(track);
        if (isSlider) {
          const thumb = document.createElement('span');
          thumb.className = 'ge-dil-slider-thumb';
          thumb.style.left = progress + '%';
          slider.append(thumb);
        }
        parent.append(slider);
      } else if (HTML_TAGS.has(type)) {
        const tag = type === 'table-cell' && props.header === true ? 'th'
          : type === 'list' && ['number', 'numbered', 'ordered', 'decimal'].includes(props.marker) ? 'ol'
          : HTML_TAGS.get(type);
        const element = document.createElement(tag);
        element.className = 'ge-dil-' + type;
        applyStyle(element, type, props);
        if (type === 'grid' || type === 'compare') {
          element.setAttribute('data-dil-layout', 'grid');
          const columns = clamp(Math.round(number(props.columns) ?? 2), 1, 6);
          element.style.setProperty('--ge-dil-columns', String(columns));
        }
        if (type === 'icon') {
          const glyph = ICONS.get(props.name);
          if (!glyph) return;
          element.textContent = glyph;
          element.setAttribute('aria-hidden', 'true');
        } else if (type === 'math' && typeof props.value === 'string') {
          element.textContent = textValue(props.value);
          if (props.block === true) element.classList.add('ge-dil-math-block');
        } else {
          append(element, children, depth + 1);
        }
        parent.append(element);
      }
    }

    function buildSvg(value, depth) {
      const element = document.createElementNS(SVG_NS, value.type);
      const props = value.props;
      if (props && typeof props === 'object') {
        for (const [source, target] of SVG_ATTRIBUTES) {
          const attribute = svgAttribute(target, props[source] ?? props[target]);
          if (!attribute || attribute.length > remainingText) continue;
          remainingText -= attribute.length;
          element.setAttribute(target, attribute);
        }
      }
      append(element, value.children, depth + 1, true);
      return element;
    }

    function svgImage(value, depth) {
      if (typeof parseSvg !== 'function' || remainingImages <= 0 || remainingPixels <= 0) return null;
      const serializer = new document.defaultView.XMLSerializer();
      const parsed = parseSvg(serializer.serializeToString(buildSvg(value, depth)), document);
      if (!parsed?.svg || !parsed.size) return null;
      const width = number(parsed.size.width);
      const height = number(parsed.size.height);
      if (!width || !height || width < 0 || height < 0 || width > 1600 || height > 2400) return null;
      const pixels = Math.ceil(width) * Math.ceil(height);
      if (pixels > remainingPixels) return null;
      remainingPixels -= pixels;
      remainingImages--;
      // Give the image intrinsic dimensions even when DIL specified a percentage width.
      parsed.svg.setAttribute('width', String(width));
      parsed.svg.setAttribute('height', String(height));
      const source = serializer.serializeToString(parsed.svg);
      const utf8 = new document.defaultView.TextEncoder().encode(source);
      let binary = '';
      for (const byte of utf8) binary += String.fromCharCode(byte);
      const image = document.createElement('img');
      image.className = 'ge-dil-svg-image';
      image.alt = typeof parsed.title === 'string' ? parsed.title : '';
      image.width = Math.max(1, Math.round(width));
      image.height = Math.max(1, Math.round(height));
      image.src = 'data:image/svg+xml;base64,' + document.defaultView.btoa(binary);
      return image;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'ge-dil-visual';
    append(wrapper, node, 0);
    if (!wrapper.textContent.trim() && !wrapper.querySelector('img, .ge-dil-slider, [style*="background-color"]')) {
      return null;
    }
    if (wrapper.childNodes.length === 1 && wrapper.firstChild.matches?.('.ge-dil-svg-image')) {
      wrapper.classList.add('ge-dil-standalone-svg');
    }
    return wrapper;
  }

  api.createDilVisual = createDilVisual;
})(globalThis);
