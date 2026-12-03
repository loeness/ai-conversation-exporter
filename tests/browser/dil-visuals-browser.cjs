'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const extension = path.join(root, 'extension');
const output = path.join(root, 'test-results', 'dil-visuals-' + Date.now());
const bundledPython = path.join(os.homedir(), '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'python', 'python.exe');
const python = process.env.GPT_EXPORTER_TEST_PYTHON || (fs.existsSync(bundledPython) ? bundledPython : 'python');
const executablePath = process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE;
const shareId = 'a1234567-1234-4123-8123-123456789012';
const sharePath = '/share/' + shareId;
const userId = 'user-map';
const assistantId = 'assistant-map';
const question = 'How does the watershed survey dashboard look?';
const intro = 'The survey follows two tributaries.';
const between = 'The map identifies both measuring stations.';
const result = 'Keep the survey at its recorded settings.';
const caption = 'Map of the watershed';
const cells = ['Alder Station', 'Birch Station'];
const cellNotes = ['Upstream intake', 'Downstream intake'];
const currentStep = 'Survey in progress';
const afterStep = 'Survey finished';
const fileCitation = '\uE200filecite\uE202turn0file987\uE201';
const transcriptQuestion = 'Question from transcript fallback';
const fallback = [
  intro, 'Unrendered watershed graphic.', between, 'Unrendered station grid.',
  'Unrendered range and bars.', 'Unrendered stepper widget.', result, 'Survey notes' + fileCitation + '.'
].join('\n\n');
const code = `
document.documentElement.dataset.dilVisualSourceRan = 'yes';
DIL.render(__dil.jsx(() => {
  const [level, setLevel] = DIL.useState(25, { key: 'level' });
  const [step, setStep] = DIL.useState(0, { key: 'step' });
  return __dil.jsx(__dil.Fragment, null,
    __dil.jsx('text', null, '${intro}'),
    __dil.jsx('column', null,
      __dil.jsx('svg', { viewBox: '0 0 240 74' },
        __dil.jsx('defs', null, __dil.jsx('marker', {
          id: 'water-arrow', refX: 5, refY: 3, markerWidth: 6, markerHeight: 6, orient: 'auto'
        }, __dil.jsx('path', { d: 'M0 0 L6 3 L0 6 Z', fill: '#374151' }))),
        __dil.jsx('rect', { x: 5, y: 7, width: 104, height: 60, fill: '#cc31aa' }),
        __dil.jsx('rect', { x: 130, y: 7, width: 104, height: 60, fill: '#04a3a2' }),
        __dil.jsx('line', { x1: 113, y1: 37, x2: 125, y2: 37, stroke: '#374151', markerEnd: 'url(#water-arrow)' })
      ),
      __dil.jsx('caption', null, '${caption}')),
    __dil.jsx('text', null, '${between}'),
    __dil.jsx('grid', { columns: 2 },
      __dil.jsx('grid-item', null,
        __dil.jsx('box', { padding: 2, background: '#e0f2f1', border: true },
          __dil.jsx('text', null, '${cells[0]}'),
          __dil.jsx('text', null, '${cellNotes[0]}'))),
      __dil.jsx('grid-item', null,
        __dil.jsx('box', { padding: 2, background: '#e4e8f5', border: true },
          __dil.jsx('text', null, '${cells[1]}'),
          __dil.jsx('text', null, '${cellNotes[1]}')))),
    __dil.jsx('card', null,
      __dil.jsx('title', null, 'Intake capacity'),
      __dil.jsx('text', null, level + '% recorded'),
      __dil.jsx('slider', {
        value: level, min: 0, max: 100, step: 1,
        onChange: () => { document.documentElement.dataset.dilVisualCallbackRan = 'yes'; setLevel(100); }
      }),
      __dil.jsx('div', { style: { display: 'flex' } },
        __dil.jsx('box', { style: { width: level + '%', height: 12, backgroundColor: 'rgb(18, 121, 64)' } }),
        __dil.jsx('box', { style: { width: (100 - level) + '%', height: 12, background: '#bd561a' } }),
        __dil.jsx('p', { hidden: true }, 'Hidden capacity hint.'),
        __dil.jsx('tooltip', null, 'Hover-only explanation.'))),
    __dil.jsx('card', null,
      __dil.jsx('title', null, 'Survey stage'),
      __dil.jsx('svg', { viewBox: '0 0 160 60' },
        __dil.jsx('circle', { cx: 80, cy: 30, r: 26, fill: step === 1 ? '#185acb' : '#f75e23' })
      ),
      __dil.jsx('caption', null, step === 1 ? '${currentStep}' : '${afterStep}'),
      __dil.jsx('button', { onClick: () => setStep(0) }, 'Survey planned'),
      __dil.jsx('button', { onClick: () => {
        document.documentElement.dataset.dilVisualCallbackRan = 'yes';
        setStep(2);
      } }, '${afterStep}')),
    __dil.jsx('text', null, '${result}')
  );
}));
`;

function sharedPage() {
  const transcript = {
    rows: [
      { key: userId, origin: 'server', frame: { id: userId, role: 'user', text: transcriptQuestion } },
      {
        key: assistantId,
        origin: 'server',
        frame: { id: assistantId, role: 'assistant', text: fallback },
        source: {
          messageId: assistantId, publicShareId: shareId,
          dil: { kind: 'dil', renderer: 'dil-v2', code, fallbackMarkdown: fallback,
            constants: {}, viewState: { root: { level: 63, step: 1 } } }
        }
      }
    ]
  };
  const json = JSON.stringify(transcript).replace(/</g, '\\u003c')
    .replace(/[\uE200-\uE202]/g, character => '\\u' + character.charCodeAt(0).toString(16));
  return `<!doctype html><meta charset="utf-8"><title>Watershed fixture</title>
    <script id="octane-conversation-transcript" type="application/json">${json}</script>
    <main><article data-testid="conversation-turn-1">
      <div data-message-author-role="assistant" data-message-id="${assistantId}">Synthetic DOM fallback</div>
      <div data-message-author-role="assistant" data-message-channel="analysis">PRIVATE_SURVEY_REASONING</div>
      <div data-message-author-role="tool" data-message-type="tool">PRIVATE_SURVEY_TOOL</div>
    </article></main>`;
}

function shareGraph() {
  const mapping = { root: { id: 'root', parent: null, children: [], message: null } };
  let parent = 'root';
  for (const [id, role, text, channel] of [
    [userId, 'user', question],
    ['survey-analysis', 'assistant', 'PRIVATE_SURVEY_REASONING', 'analysis'],
    ['survey-tool', 'tool', 'PRIVATE_SURVEY_TOOL'],
    [assistantId, 'assistant', fallback]
  ]) {
    mapping[id] = {
      id, parent, children: [],
      message: { id, author: { role }, metadata: { channel }, content: { content_type: 'text', parts: [text] } }
    };
    mapping[parent].children.push(id);
    parent = id;
  }
  return { conversation_id: shareId, title: 'Watershed fixture', current_node: parent, mapping };
}

function assertText(text, { cardText = true } = {}) {
  const body = text.replace(/\s+/g, ' ');
  const expected = [
    question, intro, caption, between, cells[0], cellNotes[0], cells[1], cellNotes[1],
    ...(cardText ? ['Intake capacity', '63% recorded', 'Survey stage', currentStep] : []),
    result, 'Survey notes.'
  ];
  let offset = 0;
  for (const snippet of expected) {
    const index = body.indexOf(snippet, offset);
    assert.ok(index >= 0, `Missing or out of order: ${snippet}\n${body}`);
    offset = index + snippet.length;
  }
  assert.doesNotMatch(body, /Unrendered|Synthetic DOM fallback|PRIVATE_SURVEY|filecite|turn0file987|[\uE200-\uE202]|25% recorded|Survey finished|Survey planned|Hidden capacity hint|Hover-only explanation|__dil|DIL\.render|ge-static-visual/i);
  assert.ok(!body.includes(transcriptQuestion), 'The reader uses the shared conversation graph for the question');
  if (cardText) assert.equal(body.split(currentStep).length - 1, 1, 'The recorded step occurs once');
}

async function assertPreview(reader) {
  const preview = reader.locator('#preview-content');
  const response = preview.locator('article[data-role="assistant"]');
  const images = response.locator('img.ge-dil-svg-image');
  await images.last().waitFor();
  assert.equal(await preview.locator('article[data-role]').count(), 2);
  assert.equal(await images.count(), 2, 'The map and the recorded step each supply one image');
  const imageSizes = await images.evaluateAll(items => Promise.all(items.map(async image => {
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  })));
  assert.deepEqual(imageSizes, [[240, 74], [160, 60]]);
  const grid = response.locator('.ge-dil-grid');
  const columns = await grid.locator('.ge-dil-grid-item').evaluateAll(items => items.map(item => {
    const { x, y, width } = item.getBoundingClientRect();
    return { x, y, width, label: item.innerText };
  }));
  assert.deepEqual(columns.map(({ label }) => label), cells.map((cell, index) => cell + '\n' + cellNotes[index]));
  assert.equal(columns[0].y, columns[1].y, 'Grid cells share a row');
  assert.ok(columns[0].width > 100 && columns[1].width > 100 && columns[1].x > columns[0].x + columns[0].width);
  const slider = response.locator('.ge-dil-slider');
  assert.equal(await slider.getAttribute('aria-label'), '63 / 0 / 100');
  const capacity = response.locator('.ge-dil-card').filter({ hasText: 'Intake capacity' });
  const bars = await capacity.locator('.ge-dil-box').evaluateAll(items => items.map(item => ({
    fraction: item.getBoundingClientRect().width / item.parentElement.clientWidth,
    y: item.getBoundingClientRect().y,
    color: getComputedStyle(item).backgroundColor
  })));
  assert.equal(bars[0].y, bars[1].y, 'The two portions share a row');
  assert.deepEqual(bars.map(({ color }) => color), ['rgb(18, 121, 64)', 'rgb(189, 86, 26)']);
  for (const [index, proportion] of [0.63, 0.37].entries()) {
    assert.ok(Math.abs(bars[index].fraction - proportion) < 0.04, 'Capacity bar reflects the saved setting');
  }
  assert.equal(await response.locator('.ge-dil-card').filter({ hasText: 'Survey stage' }).count(), 1);
  assert.equal(await response.locator('button, input, script, iframe').count(), 0);
  assertText(await preview.innerText());
}

function assertPdf(file) {
  const inspect = `
import json, sys
from pypdf import PdfReader

pages = PdfReader(sys.argv[1]).pages
images = []
colors = [(204, 49, 170), (4, 163, 162), (24, 90, 203), (247, 94, 35), (18, 121, 64), (189, 86, 26)]
for page in pages:
    for entry in page.images:
        image = entry.image.convert('RGB')
        counts = dict((color, count) for count, color in image.getcolors(image.width * image.height))
        images.append([counts.get(color, 0) for color in colors])
print(json.dumps({'text': '\\n'.join(page.extract_text() or '' for page in pages), 'images': images}))
`;
  const pdf = JSON.parse(execFileSync(python, ['-c', inspect, file], { encoding: 'utf8' }));
  assertText(pdf.text, { cardText: false });
  for (const [index, cell] of cells.entries()) {
    assert.ok(pdf.text.includes(cell + '\n' + cellNotes[index]), 'PDF keeps distinct text lines in the comparison panel');
  }
  assert.equal(pdf.images.filter(counts => counts[0] > 100 && counts[1] > 100).length, 1, 'PDF embeds the colored map');
  assert.equal(pdf.images.filter(counts => counts[2] > 100).length, 1, 'PDF embeds the recorded step once');
  assert.ok(pdf.images.every(counts => counts[3] < 100), 'The alternate step color is absent');
  assert.equal(pdf.images.filter(counts => counts[4] > 100 && counts[5] > 100).length, 1, 'PDF embeds both capacity bars together');
}

async function run() {
  const downloadsPath = path.join(output, 'downloads');
  fs.mkdirSync(downloadsPath, { recursive: true });
  const context = await chromium.launchPersistentContext(path.join(output, 'profile'), {
    ...(executablePath ? { executablePath } : { channel: 'chromium' }),
    headless: true, acceptDownloads: true, downloadsPath, viewport: { width: 1440, height: 1000 },
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
  });
  try {
    const errors = [];
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    await context.route(/^https?:\/\//, async route => {
      const url = new URL(route.request().url());
      if (url.origin === 'https://chatgpt.com' && url.pathname === sharePath && route.request().isNavigationRequest()) {
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: sharedPage() });
      }
      return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    });
    const chat = await context.newPage();
    await chat.addInitScript(raw => {
      window.__reactRouterContext = { state: { loaderData: {
        'routes/share.$shareId.($action)': { serverResponse: { data: raw } }
      } } };
    }, shareGraph());
    await chat.goto('https://chatgpt.com' + sharePath);
    const pendingReader = context.waitForEvent('page');
    await chat.locator('#gpt-exporter-select').click();
    const reader = await pendingReader;
    await assertPreview(reader);

    await reader.locator('[data-format="pdf"]').click();
    await reader.waitForFunction(() => document.querySelector('#pdf-preview-frame')?.src.startsWith('blob:')
      && !document.querySelector('#pdf-preview-download')?.disabled, null, { timeout: 60000 });
    const pendingDownload = reader.waitForEvent('download');
    await reader.locator('#pdf-preview-download').click();
    const file = path.join(output, 'watershed.pdf');
    await (await pendingDownload).saveAs(file);
    assertPdf(file);

    for (const page of [chat, reader]) {
      assert.equal(await page.locator('[data-dil-visual-source-ran], [data-dil-visual-callback-ran]').count(), 0);
    }
    assert.deepEqual(errors, []);
    console.log('DIL reader and downloaded PDF checks passed. Output: ' + output);
  } finally {
    await context.close();
  }
}

module.exports = { sharedPage, assertPdf };

if (require.main === module) run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
