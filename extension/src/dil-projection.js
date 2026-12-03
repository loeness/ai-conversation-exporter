((root) => {
  'use strict';
  const t = (key, ...args) => globalThis.GptExporter?.i18n?.t(key, ...args) ?? key.replace(/\{(\d+)\}/g, (match, index) => index < args.length ? String(args[index]) : match);

  const api = root.GptExporter || (root.GptExporter = {});
  const LANGUAGE = 'ge-static-visual';
  const MAX_VISUAL_LENGTH = 60000;
  const MAX_TOTAL_LENGTH = 256000;
  const MAX_FALLBACK_LENGTH = 4000;
  const FENCE = '```';
  const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
  const CONTROL_FALLBACK = /^(?:Current selection unavailable[.]?|当前(?:选择|选项|所选项)不可用[。.]?)$/im;
  const GRAPHIC_TYPES = new Set(['svg', 'grid', 'slider', 'progress', 'progress-bar', 'line-chart', 'bar-chart']);
  const LAYOUT_TYPES = new Set(['box', 'card', 'row', 'col', 'column', 'stack', 'div', 'section', 'grid-item']);

  function childrenOf(node) {
    return node && Array.isArray(node.children) ? node.children : [];
  }

  function sceneText(node, portable = false) {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (!node || node.props?.hidden === true || node.props?.style?.display === 'none') return '';
    if (node.type === 'math') return String(node.props?.value || '');
    if (['slider', 'progress', 'progress-bar'].includes(node.type)) {
      return portable ? String(node.props?.value ?? node.props?.defaultValue ?? '') : '';
    }
    const children = childrenOf(node);
    const separator = portable && !['text', 'title', 'caption', 'label', 'bold', 'strong'].includes(node.type) ? '\n' : '';
    return children.map((child) => sceneText(child, portable)).filter(Boolean).join(separator);
  }

  function isVisual(node) {
    if (!node || typeof node !== 'object') return false;
    if (node.props?.hidden === true || node.props?.style?.display === 'none') return false;
    if (GRAPHIC_TYPES.has(node.type)) return true;
    const children = childrenOf(node);
    if (LAYOUT_TYPES.has(node.type)) {
      const tiles = children.filter((child) => {
        if (!LAYOUT_TYPES.has(child?.type) || child.props?.hidden === true || child.props?.style?.display === 'none') return false;
        const props = child.props ?? {};
        return child.type === 'card' || props.background || props.backgroundColor || props.border ||
          props.selected || props.style?.background || props.style?.backgroundColor || props.style?.border;
      });
      if (tiles.length >= 2) return true;
    }
    return children.some(isVisual);
  }

  function anchorKey(text) {
    return String(text).replace(/\\[()[\]]/g, '').replace(/\\([!-\x2f:-@\[-`{-~])/g, '$1')
      .replace(/^ {0,3}#{1,6}[ \t]+/gm, '').replace(/^ {0,3}(?:> ?|[-+*][ \t]+|\d+[.)][ \t]+)/gm, '')
      .replace(/^[- |:]+$/gm, '')
      .replace(/[\s*_`$|]/g, '');
  }

  function markdownBlocks(markdown) {
    const blocks = [];
    let offset = 0;
    let start = 0;
    let end = 0;
    let fence = null;
    let fencedBlock = false;
    const finish = () => {
      if (end > start) blocks.push({
        start, end, key: fencedBlock ? '' : anchorKey(markdown.slice(start, end))
      });
      fencedBlock = false;
      start = end = offset;
    };
    for (const line of markdown.split('\n')) {
      const marker = FENCE_OPEN.exec(line);
      if (marker && !fence) {
        finish();
        fence = marker[1];
        fencedBlock = true;
      } else if (fence && marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
        end = offset + line.length;
        fence = null;
        finish();
        start = end = offset + line.length + 1;
      } else if (!fence && !line.trim()) {
        finish();
        start = end = offset + line.length + 1;
      } else {
        end = offset + line.length;
      }
      offset += line.length + 1;
    }
    finish();
    return blocks;
  }

  function locateAnchors(blocks, scene) {
    const locations = new Map();
    for (const [index, block] of blocks.entries()) {
      if (!block.key) continue;
      const candidates = locations.get(block.key) || [];
      candidates.push(index);
      locations.set(block.key, candidates);
    }
    const anchors = new Map();
    let last = -1;
    for (const { index, node, visual } of scene) {
      if (visual) continue;
      const key = anchorKey(sceneText(node));
      const matches = locations.get(key);
      if (!key || key.length < 4 || matches?.length !== 1 || matches[0] <= last) continue;
      last = matches[0];
      anchors.set(index, last);
    }
    return anchors;
  }

  function portableText(node) {
    const text = sceneText(node, true);
    return (api.stripCitationTokens?.(text, 'assistant') ?? text).replace(/\u0000/g, '').replace(/\n{3,}/g, '\n\n')
      .trim().slice(0, MAX_FALLBACK_LENGTH);
  }

  function encodeVisual(node) {
    const value = JSON.stringify({ node, text: portableText(node) });
    return value.length <= MAX_VISUAL_LENGTH ? FENCE + LANGUAGE + '\n' + value + '\n' + FENCE : '';
  }

  function projectDilVisuals(value, dil) {
    const markdown = String(value || '');
    if (!dil || !api.extractDilStaticBlocks) return markdown;
    const blocks = markdownBlocks(markdown);
    const { blocks: staticBlocks, childCount } = api.extractDilStaticBlocks(dil);
    const scene = staticBlocks.map((entry) => ({ ...entry, visual: isVisual(entry.node) }));
    if (!scene.some((entry) => entry.visual)) return markdown;
    const anchors = locateAnchors(blocks, scene);
    const replacements = [];
    let total = 0;
    for (let cursor = 0; cursor < scene.length; cursor++) {
      const first = scene[cursor];
      if (!first.visual) continue;
      const visuals = [first];
      while (scene[cursor + 1]?.visual && scene[cursor + 1].index === scene[cursor].index + 1) {
        visuals.push(scene[++cursor]);
      }
      const last = visuals.at(-1);
      const before = first.index === 0 ? -1 : anchors.get(first.index - 1);
      const after = last.index === childCount - 1 ? blocks.length : anchors.get(last.index + 1);
      if (before === undefined || after === undefined || after <= before || after - before > 50) continue;
      const start = blocks[before]?.end ?? 0;
      const end = blocks[after]?.start ?? markdown.length;
      if (CONTROL_FALLBACK.test(markdown.slice(start, end)) || start < (replacements.at(-1)?.end ?? 0)) continue;
      const encoded = visuals.map(({ node }) => encodeVisual(node));
      if (encoded.some((item) => !item)) continue;
      const replacement = '\n\n' + encoded.join('\n\n') + '\n\n';
      if (total + replacement.length > MAX_TOTAL_LENGTH) continue;
      replacements.push({ start, end, replacement });
      total += replacement.length;
    }
    if (!replacements.length) return markdown;
    let result = '';
    let offset = 0;
    for (const { start, end, replacement } of replacements) {
      result += markdown.slice(offset, start) + replacement;
      offset = end;
    }
    return result + markdown.slice(offset);
  }

  function decodeDilVisual(value) {
    if (typeof value !== 'string' || value.length > MAX_VISUAL_LENGTH + 2) return null;
    try {
      const { node, text } = JSON.parse(value);
      if (!node || typeof node.type !== 'string' || typeof text !== 'string' || text.length > MAX_FALLBACK_LENGTH) return null;
      return { node, text };
    } catch {
      return null;
    }
  }

  function portableDilMarkdown(markdown) {
    if (typeof markdown !== 'string' || !markdown.includes(FENCE + LANGUAGE)) return markdown;
    return markdown.replace(/^`{3}ge-static-visual\r?\n([^\r\n]+)\r?\n`{3}[ \t]*$/gm, (marker, payload) => {
      const visual = decodeDilVisual(payload);
      if (!visual) return marker;
      return visual.text || t("图形");
    });
  }

  api.projectDilVisuals = projectDilVisuals;
  api.decodeDilVisual = decodeDilVisual;
  api.portableDilMarkdown = portableDilMarkdown;
})(globalThis);
