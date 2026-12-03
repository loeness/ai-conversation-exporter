'use strict';

// Capture the README screenshots from the actual unpacked extension.
// All browser requests are served by a deterministic, synthetic fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const PNG = require('png-js');

const root = path.resolve(__dirname, '..');
const extension = path.join(root, 'extension');
const shots = path.resolve(process.argv[2] || path.join(root, 'docs', 'screenshots'));
const id = 'd0c5da7a-032b-4c24-9c5f-a420d9a43185';
const chart = '\uE200genui\uE202' + JSON.stringify({ charts_widget_v2: { content: {
  type: 'bar',
  title: 'Estimated average access time',
  xLabel: 'Scenario',
  yLabel: 'Latency (ns)',
  labels: ['Average (ns)'],
  points: [['Mostly hits', 3.2], ['Mixed access', 6.8], ['Frequent misses', 12.2]]
} } }) + '\uE201';

const demo = [
  ['user', 'How does a cache change average memory access time?'],
  ['assistant', String.raw`### Memory access, at a glance

A cache hit avoids the extra trip to main memory. The hit rate determines how often that trip is needed.

$$T_{\mathrm{avg}}=T_{\mathrm{cache}}+(1-h)\,\Delta T_{\mathrm{miss}}$$

~~~mermaid
flowchart LR
  CPU[CPU request] --> Cache{Cache hit?}
  Cache -->|Yes| Data[Return data]
  Cache -->|No| Memory[Main memory]
  Memory --> Data
  classDef request fill:#eaf3ff,stroke:#6d9bd4,color:#234e7d
  classDef success fill:#e4f2e9,stroke:#79ac91,color:#24533f
  class CPU,Cache,Memory request
  class Data success
~~~

~~~svg
<svg xmlns="http://www.w3.org/2000/svg" width="630" height="88" viewBox="0 0 630 88" aria-label="Cache access cost breakdown">
  <rect x="8" y="12" width="194" height="64" rx="12" fill="#eff7f2" stroke="#a1c4ae"/>
  <rect x="218" y="12" width="194" height="64" rx="12" fill="#eef5fc" stroke="#b0c9e8"/>
  <rect x="428" y="12" width="194" height="64" rx="12" fill="#fcf4e6" stroke="#dec390"/>
  <text x="105" y="40" text-anchor="middle" fill="#225943" font-size="15" font-weight="700">Cache lookup</text>
  <text x="105" y="60" text-anchor="middle" fill="#486c5e" font-size="12">Paid on every request</text>
  <text x="315" y="40" text-anchor="middle" fill="#315579" font-size="15" font-weight="700">Miss rate</text>
  <text x="315" y="60" text-anchor="middle" fill="#54718a" font-size="12">1 minus the hit rate</text>
  <text x="525" y="40" text-anchor="middle" fill="#76511e" font-size="15" font-weight="700">Miss penalty</text>
  <text x="525" y="60" text-anchor="middle" fill="#866844" font-size="12">Extra time on a miss</text>
</svg>
~~~

${chart}

*Illustrative values; not a hardware benchmark.*`],
  ['user', 'What should I compare across configurations?'],
  ['assistant', 'Keep the workload fixed. Report the hit rate and the average latency together.']
];

function graph() {
  const mapping = { root: { id: 'root', parent: null, children: ['m1'], message: null } };
  for (const [i, [role, text]] of demo.entries()) {
    const msg = 'm' + (i + 1);
    mapping[msg] = {
      id: msg, parent: i ? 'm' + i : 'root', children: i + 1 < demo.length ? ['m' + (i + 2)] : [],
      message: { id: msg, author: { role }, create_time: 1780400000 + i, metadata: {},
        content: { content_type: 'text', parts: [text] } }
    };
  }
  return { conversation_id: id, title: 'Cache performance notes', current_node: 'm4', mapping };
}

async function main() {
  await fs.mkdir(shots, { recursive: true });
  const tempRoot = await fs.realpath(os.tmpdir());
  const profile = await fs.mkdtemp(path.join(tempRoot, 'gpt-exporter-docshots-'));
  try {
    const context = await chromium.launchPersistentContext(profile, {
      headless: true, acceptDownloads: true, colorScheme: 'light', viewport: { width: 1440, height: 1090 }, deviceScaleFactor: 1,
      ...(process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE ? { executablePath: process.env.GPT_EXPORTER_CHROMIUM_EXECUTABLE } : { channel: 'chromium' }),
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
    });
    try {
      const blocked = [];
      await context.route(/^https?:\/\//, route => {
        const url = new URL(route.request().url());
        if (url.origin !== 'https://chatgpt.com') { blocked.push(url.origin); return route.abort(); }
        if (url.pathname === '/api/auth/session') return route.fulfill({ json: { accessToken: 'fixture-only' } });
        if (url.pathname === '/backend-api/conversation/' + id) return route.fulfill({ json: graph() });
        if (route.request().isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body:
          '<!doctype html><title>Cache performance notes</title><main><article data-testid="conversation-turn-1"><div data-message-author-role="user" data-message-id="m1">Synthetic preview fixture</div></article></main>' });
        return route.fulfill({ status: 404 });
      });
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/' + id);
      const opened = context.waitForEvent('page');
      await page.locator('#gpt-exporter-select').click();
      const reader = await opened;
      const content = reader.locator('#preview-content');
      await content.locator('svg.ge-mermaid-diagram').waitFor();
      await content.locator('img.ge-authored-svg').waitFor();
      await content.locator('.ge-data-chart img').waitFor();
      await content.locator('.ge-rendered-math').waitFor();
      assert.equal(await content.locator('article[data-role]').count(), 4);
      await reader.locator('label.metadata-toggle').click();
      await reader.locator('#preview-content header dl').waitFor({ state: 'hidden' });
      await reader.evaluate(() => document.fonts.ready);
      await reader.setViewportSize({ width: 1440, height: 1340 });
      await reader.screenshot({ path: path.join(shots, 'conversation-reader.png'), animations: 'disabled' });
      await reader.setViewportSize({ width: 1440, height: 1090 });

      await reader.locator('[data-format="pdf"]').click();
      // Wait for a valid first preview, then test editable controls and the remote-free download.
      const pdfReady = previous => reader.waitForFunction(old => {
        const frame = document.querySelector('#pdf-preview-frame');
        const button = document.querySelector('#pdf-preview-download');
        return !frame.hidden && frame.src.startsWith('blob:') && frame.src !== old && !button.disabled && frame.src;
      }, previous, { timeout: 45000 });
      const first = await (await pdfReady('')).jsonValue();
      await reader.locator('#pdf-font-size').fill('11');
      await reader.locator('#pdf-density').selectOption('standard');
      await reader.locator('#pdf-page-size').selectOption('LETTER');
      const rendered = await (await pdfReady(first)).jsonValue();
      const bytes = await reader.evaluate(async src => (await (await fetch(src)).arrayBuffer()).byteLength, rendered);
      assert.ok(bytes > 60000, 'PDF includes rendered figures');
      const downloadEvent = reader.waitForEvent('download');
      await reader.locator('#pdf-preview-download').click();
      const download = await downloadEvent;
      const file = await download.path();
      assert.equal((await fs.stat(file)).size, bytes);
      // The iframe has a Blob URL before Chromium's own embedded viewer paints.
      // Wait for the white PDF page to appear in the real screenshot.
      let painted = false;
      for (let attempt = 0; attempt < 20; attempt++) {
        const shot = await reader.screenshot({ animations: 'disabled' });
        const png = new PNG(shot);
        const rgba = await new Promise(resolve => png.decode(resolve));
        const offset = (Math.round(png.height * 0.47) * png.width + Math.round(png.width * 0.73)) * 4;
        if (rgba[offset] > 180 && rgba[offset+1] > 180 && rgba[offset+2] > 180) {
          // Use Chromium's viewer zoom and close its thumbnail rail so the
          // entire page fits at the fixed capture viewport.
          const frame = await reader.locator('#pdf-preview-frame').boundingBox();
          assert.ok(frame && frame.width > 1000);
          await reader.mouse.click(frame.x + 655, frame.y + 28);
          await reader.keyboard.press('Control+a');
          await reader.keyboard.insertText('72');
          await reader.keyboard.press('Enter');
          await reader.mouse.click(frame.x + 33, frame.y + 28);
          await new Promise(resolve => setTimeout(resolve, 350));
          await reader.screenshot({ path: path.join(shots, 'pdf-layout-preview.png'), animations: 'disabled' });
          painted = true;
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      assert.ok(painted, 'Chromium painted the paginated PDF before the screenshot');
      assert.deepEqual(blocked, []);
      console.log('Captured two real extension views and verified the downloaded PDF.');
    } finally { await context.close(); }
  } finally {
    if (path.dirname(profile) === tempRoot && path.basename(profile).startsWith('gpt-exporter-docshots-')) {
      await fs.rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
