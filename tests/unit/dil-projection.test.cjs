'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

globalThis.acorn = require('acorn');
require('../../extension/src/conversation/comparison-extractor.js');
require('../../extension/src/rendering/dil-projection.js');
const { projectDilVisuals, portableDilMarkdown } = globalThis.GptExporter;

function payload(children) {
  return {
    constants: {},
    code: `DIL.render(__dil.jsx(() => {
      return __dil.jsx(__dil.Fragment, null, ${children.join(',')});
    }));`
  };
}

const diagram = "__dil.jsx('svg',{viewBox:'0 0 100 40'},__dil.jsx('text',{x:10,y:20},'North connector'))";
const question = "__dil.jsx('title',null,'2. Route overview')";
const conclusion = "__dil.jsx('text',null,'The route connects both terminals.')";
const heading = '## 2\\. Route overview';
const closing = 'The route connects both terminals.';

test('adds a static scene between Markdown anchors while preserving the trailing code fence', () => {
  const tail = '\n\n```text\nDiagnostic notes\n```';
  const input = heading + '\n\n[Graphic unavailable]\n\n' + closing + tail;
  const result = projectDilVisuals(input, payload([question, diagram, conclusion]));
  assert.equal(portableDilMarkdown(result), heading + '\n\nNorth connector\n\n' + closing + tail);
});

test('keeps graphics at the beginning and end of a reply, including a graphics-only reply', () => {
  const middle = "__dil.jsx('text',null,'Terminals are marked below.')";
  const input = 'Terminals are marked below.';
  const result = projectDilVisuals(input, payload([diagram, middle, diagram]));
  assert.deepEqual(portableDilMarkdown(result).trim().split('\n\n'),
    ['North connector', input, 'North connector']);
  assert.equal(portableDilMarkdown(projectDilVisuals('', payload([diagram]))).trim(), 'North connector');
});

test('leaves ambiguous fallback spans and unresolved sibling content intact', () => {
  const repeated = [heading, 'Keep this prose', heading, closing].join('\n\n');
  assert.equal(projectDilVisuals(repeated, payload([question, diagram, conclusion])), repeated);
  const unresolved = [heading, 'Unsupported scene and explanation.', closing].join('\n\n');
  assert.equal(projectDilVisuals(unresolved, payload([question, diagram, 'globalThis.unknown()', conclusion])), unresolved);
});

test('keeps styled tiles as a scene and omits hidden details from the portable view', () => {
  const tiles = `__dil.jsx('div', { style: { display: 'flex' } },
    __dil.jsx('div', { style: { width: '35%', backgroundColor: 'mistyrose' } }, 'Local data'),
    __dil.jsx('div', { style: { width: '65%', background: '#acf' } }, 'Remote data'),
    __dil.jsx('p', { hidden: true }, globalThis.unsupported()),
    __dil.jsx('tooltip', null, 'Hover hint'))`;
  const result = projectDilVisuals(heading + '\n\nFallback\n\n' + closing, payload([question, tiles, conclusion]));
  assert.match(result, /"width":"35%","backgroundColor":"mistyrose"/);
  assert.equal(portableDilMarkdown(result), heading + '\n\nLocal data\nRemote data\n\n' + closing);
});
