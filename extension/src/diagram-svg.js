(function attachGptExporterDiagramSvg(root) {
  'use strict';

  const api = root.GptExporter || (root.GptExporter = {});
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SVG_DIAGRAM_TAGS = new Set('svg g defs marker rect circle ellipse path line polyline polygon text tspan title desc'.split(' '));
  const SVG_NUMBER = /[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?/gi;
  const SVG_LENGTH = /^[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?(?:px|em|rem|pt|%)?$/i;
  const SVG_LENGTH_ATTRS = new Set(('x y x1 y1 x2 y2 cx cy r rx ry width height dx dy refX refY markerWidth markerHeight ' +
    'stroke-width stroke-dashoffset stroke-miterlimit font-size letter-spacing textLength opacity fill-opacity stroke-opacity').split(' '));
  const SVG_PAINT_ATTRS = new Set(['color', 'fill', 'stroke']);
  const SVG_ENUM_ATTRS = new Set(('preserveAspectRatio fill-rule clip-rule stroke-linecap stroke-linejoin font-weight font-style text-anchor ' +
    'dominant-baseline alignment-baseline baseline-shift lengthAdjust markerUnits role aria-hidden vector-effect').split(' '));
  const MAX_DIAGRAM_SOURCE = 200000;

  function boundedSvgNumbers(value, syntax) {
    const numbers = Array.from(value.matchAll(SVG_NUMBER), ([number]) => Number(number));
    return syntax.test(value.replace(SVG_NUMBER, '0')) && numbers.every((number) => Number.isFinite(number) && Math.abs(number) <= 1e6);
  }

  function validDiagramAttribute(element, { name, value }) {
    if (name === 'xmlns') return element.localName === 'svg' && value === SVG_NS;
    if (name === 'id') return /^[A-Za-z_][\w.:-]{0,100}$/.test(value);
    if (SVG_LENGTH_ATTRS.has(name)) return SVG_LENGTH.test(value) && Math.abs(parseFloat(value)) <= 1e6;
    if (SVG_PAINT_ATTRS.has(name)) return /^(?:#[\da-f]{3,8}|[a-z]{1,24}|rgba?\([\d.,%\s]+\)|hsla?\([\d.,%\s]+\))$/i.test(value);
    if (SVG_ENUM_ATTRS.has(name)) return /^[\w\s.%+-]{1,80}$/.test(value);
    if (name === 'font-family') return /^[\w\s,'"-]{1,120}$/.test(value);
    if (name === 'aria-label') return value.length <= 300;
    if (name === 'd') return value.length <= 20000 && boundedSvgNumbers(value, /^[0\s,.MmZzLlHhVvCcSsQqTtAa]+$/);
    if (['viewBox', 'points', 'stroke-dasharray'].includes(name)) {
      return (name === 'stroke-dasharray' && value === 'none') || (value.length <= 12000 && boundedSvgNumbers(value, /^[0\s,]+$/));
    }
    if (name === 'transform') return value.length <= 400 && boundedSvgNumbers(value, /^(?:\s*(?:matrix|translate|scale|rotate|skewX|skewY)\([0\s,]+\)[\s,]*)+$/);
    if (name === 'orient') return value === 'auto' || value === 'auto-start-reverse' || boundedSvgNumbers(value, /^0(?:deg|rad|grad|turn)?$/);
    if (['marker-start', 'marker-mid', 'marker-end'].includes(name)) {
      return !element.closest('marker') && (value === 'none' || /^url\(#[A-Za-z_][\w.:-]{0,100}\)$/.test(value));
    }
    return false;
  }

  function diagramSize(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 ||
        width / height > 30 || height / width > 30) return null;
    const scale = Math.min(1, 1600 / width, 2400 / height);
    return { width: Math.ceil(width * scale), height: Math.ceil(height * scale) };
  }

  function parseDiagramSvg(source, document) {
    if (source.length > MAX_DIAGRAM_SOURCE || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(source)) return null;
    const Parser = document.defaultView?.DOMParser || root.DOMParser;
    if (!Parser) return null;
    const parsed = new Parser().parseFromString(source.trim(), 'image/svg+xml');
    const svg = parsed.documentElement;
    if (svg?.localName !== 'svg' || Array.from(parsed.childNodes).some((node) => node.nodeType === 7)) return null;
    const ids = new Map();
    const references = [];
    const pending = [[svg, 0]];
    let count = 0;
    while (pending.length) {
      const [element, depth] = pending.pop();
      if (++count > 1500 || depth > 64) return null;
      if (!SVG_DIAGRAM_TAGS.has(element.localName) || element.prefix || element.namespaceURI !== svg.namespaceURI ||
          (svg.namespaceURI !== null && svg.namespaceURI !== SVG_NS) ||
          (element !== svg && element.localName === 'svg') ||
          Array.from(element.childNodes).some((node) => ![1, 3, 8].includes(node.nodeType))) return null;
      for (const attribute of element.attributes) {
        if (!validDiagramAttribute(element, attribute)) return null;
        if (attribute.name === 'id') {
          if (ids.has(attribute.value)) return null;
          ids.set(attribute.value, element.localName);
        }
        if (attribute.name.startsWith('marker-') && attribute.value.startsWith('url(#')) references.push(attribute.value.slice(5, -1));
      }
      for (const child of element.children) pending.push([child, depth + 1]);
    }
    if (references.some((id) => ids.get(id) !== 'marker')) return null;
    const box = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
    if (box && (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0)) return null;
    const width = svg.getAttribute('width')?.match(/^\d+(?:\.\d+)?(?:px)?$/) ? parseFloat(svg.getAttribute('width')) : box?.[2];
    const height = svg.getAttribute('height')?.match(/^\d+(?:\.\d+)?(?:px)?$/) ? parseFloat(svg.getAttribute('height')) : box?.[3];
    const size = diagramSize(width, height);
    if (!size) return null;
    if (!box) svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('xmlns', SVG_NS);
    return { svg, size, title: svg.getAttribute('aria-label') || svg.querySelector('title')?.textContent.trim() };
  }

  api.parseDiagramSvg = parseDiagramSvg;
  api.diagramSvgSize = diagramSize;
})(typeof globalThis !== 'undefined' ? globalThis : this);
