
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../..');
const extension = path.join(root, 'extension');
const out = path.join(root, 'test-results', 'i18n-' + Date.now());
const languages = ['en', 'zh-CN', 'zh-TW', 'es', 'ja', 'ko', 'ru', 'fr', 'de'];
const fixture = '<!doctype html><meta charset="utf-8"><title>Localization fixture</title><main>' +
  '<article data-testid="conversation-turn-1"><div data-message-author-role="user" data-message-id="u1">' +
  '<div class="whitespace-pre-wrap">Keep this exact sentence. 原文不变。</div></div></article>' +
  '<article data-testid="conversation-turn-2"><div data-message-author-role="assistant" data-message-id="a1">' +
  '<div class="markdown"><p>This is original conversation content.</p></div></div></article></main>';
const translate = (lang, key) => lang === 'zh-CN' ? key : require('../../extension/locales/' + lang + '.json')[key];

(async () => {
  const browser = await chromium.launchPersistentContext(path.join(out, 'profile'), {
    channel: 'chromium', headless: true, locale: 'ja-JP', acceptDownloads: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
  });
  const errors = [];
  browser.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  try {
    await browser.route(/^https?:\/\//, route => {
      if (new URL(route.request().url()).origin === 'https://chatgpt.com') {
        return route.fulfill(route.request().isNavigationRequest() ?
          {contentType: 'text/html; charset=utf-8', body: fixture} : {status: 404});
      }
      errors.push('Unexpected network request: ' + route.request().url());
      return route.abort();
    });
    const worker = browser.serviceWorkers()[0] || await browser.waitForEvent('serviceworker');
    const base = 'chrome-extension://' + new URL(worker.url()).hostname + '/';
    const chat = await browser.newPage();
    await chat.goto('https://chatgpt.com/c/test-locales');
    const launcher = chat.locator('#gpt-exporter-select');
    const popup = await browser.newPage();
    await popup.goto(base + 'popup.html');
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.deepEqual(manifest.action.default_icon, manifest.icons, 'toolbar and browser management use the same PNGs');
    const popupMark = popup.locator('img.brand-mark');
    await popupMark.evaluate(img => img.decode());
    assert.equal(await popupMark.getAttribute('src'), 'icons/brand.svg');
    assert.equal(await popup.locator('link[rel="icon"]').getAttribute('href'), 'icons/brand.svg');
    for (const [size, asset] of Object.entries(manifest.icons)) {
      assert.ok(await popup.evaluate(async ({size, asset}) => {
        const png = new Image(), svg = new Image();
        png.src = asset;
        const source = await (await fetch('icons/brand.svg')).text();
        svg.src = 'data:image/svg+xml;base64,' + btoa(source);
        await Promise.all([png.decode(), svg.decode()]);
        if (png.naturalWidth !== size || png.naturalHeight !== size) return false;
        const pixels = image => {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
          const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, size, size);
          return ctx.getImageData(0, 0, size, size).data;
        };
        const expected = pixels(svg), actual = pixels(png);
        // Allow minor rasterization differences between Chromium builds.
        const premultiplied = (data, i) => i % 4 === 3 ? data[i] : data[i] * data[i - i % 4 + 3] / 255;
        const error = actual.reduce((sum, _, i) => sum + Math.abs(premultiplied(actual, i) - premultiplied(expected, i)), 0) / actual.length;
        return error < 5 && actual[3] === 0;
      }, {size: Number(size), asset}), size + 'px icon must match the popup and reader brand');
    }
    const select = popup.locator('#interface-language');
    await popup.waitForFunction(() => document.querySelector('#interface-language').options.length === 9 &&
      !document.querySelector('#interface-language').disabled);
    assert.equal(await select.inputValue(), 'en', 'fresh install defaults to English even in Japanese Chromium');
    assert.deepEqual(await select.locator('option').evaluateAll(items => items.map(x => x.value)), languages);
    assert.equal(await launcher.innerText(), translate('en', '选择'));
    await popup.locator('#setting-filename-format').selectOption('date-title');

    const opened = browser.waitForEvent('page');
    await launcher.click();
    const reader = await opened;
    await reader.locator('#message-list input').first().waitFor();
    const mark = reader.locator('img.brand-mark');
    await mark.evaluate(img => img.decode());
    assert.equal(await mark.getAttribute('alt'), '');
    assert.equal(await reader.locator('link[rel="icon"]').getAttribute('href'), await mark.getAttribute('src'));
    assert.equal((await mark.boundingBox()).width, 35);
    const desktopSize = reader.viewportSize();
    await reader.setViewportSize({width: 412, height: 800});
    assert.equal((await mark.boundingBox()).width, 31);
    await reader.setViewportSize(desktopSize);
    await reader.locator('#message-list input').last().uncheck();

    for (const lang of [...languages.slice(1), 'en']) {
      await select.selectOption(lang);
      await popup.waitForFunction(expected =>
        document.documentElement.lang === expected && !document.querySelector('#interface-language').disabled, lang);
      await reader.waitForFunction(expected => document.documentElement.lang === expected, lang);
      await chat.waitForFunction(expected => document.querySelector('#gpt-exporter-launcher')?.lang === expected, lang);
      assert.equal(await popup.locator('summary').innerText(), translate(lang, '导出设置'));
      assert.equal(await popup.locator('#setting-filename-format').inputValue(), 'date-title');
      assert.equal(await launcher.innerText(), translate(lang, '选择'));
      assert.equal(await reader.locator('#message-search').getAttribute('placeholder'), translate(lang, '搜索消息内容'));
      assert.equal(await reader.locator('#selection-count').innerText(), translate(lang, '已选择 {0} 条').replace('{0}', '1'));
      assert.equal(await reader.locator('#message-list input:checked').count(), 1);
      await reader.locator('#preview-content article').first().waitFor();
      assert.match(await reader.locator('#preview-content').innerText(), /Keep this exact sentence\. 原文不变。/);
      assert.equal(await reader.locator('#preview-content article').count(), 1);

      await reader.locator('[data-format="pdf"]').click();
      assert.equal(await reader.locator('#pdf-preview-title').innerText(), translate(lang, 'PDF 分页预览'));
      await reader.waitForFunction(() => !document.querySelector('#pdf-preview-download').disabled);
      const preview = await reader.evaluate(async () => [...new Uint8Array(
        await (await fetch(document.querySelector('#pdf-preview-frame').src)).arrayBuffer())]);
      const download = reader.waitForEvent('download');
      await reader.locator('#pdf-preview-download').click();
      const file = await download;
      const bytes = fs.readFileSync(await file.path());
      assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      assert.deepEqual(bytes, Buffer.from(preview), lang + ': downloaded file matches the PDF preview');
      await file.saveAs(path.join(out, lang + '.pdf'));
      await reader.locator('#close-pdf-preview').click();
      console.log(lang + ': popup, launcher, reader, selection, content and matching PDF');

      await reader.locator('[data-select="none"]').click();
      await reader.locator('[data-format="pdf"]').click();
      assert.equal(await reader.locator('#status-line').innerText(), translate(lang, '请先勾选至少一条消息。'));
      await reader.locator('#message-list input').first().check();
    }

    await reader.locator('[data-format="pdf"]').click();
    await reader.waitForFunction(() => !document.querySelector('#pdf-preview-download').disabled);
    const beforeSwitch = await reader.locator('#pdf-preview-frame').getAttribute('src');
    await select.selectOption('zh-TW');
    await popup.waitForFunction(() => document.documentElement.lang === 'zh-TW');
    await reader.waitForFunction(old => document.querySelector('#pdf-preview-frame').getAttribute('src') !== old &&
      !document.querySelector('#pdf-preview-download').disabled, beforeSwitch);
    await reader.locator('#close-pdf-preview').click();
    await popup.reload();
    await popup.waitForFunction(() => document.documentElement.lang === 'zh-TW');
    assert.equal(await select.inputValue(), 'zh-TW', 'language persists after reopening settings');
    const missing = await browser.newPage();
    await missing.goto(base + 'reader.html');
    await missing.locator('#load-error:not([hidden])').waitFor();
    assert.equal(await missing.locator('#error-title').innerText(), translate('zh-TW', '无法打开这份导出'));
    const demo = await browser.newPage();
    await demo.goto(base + 'reader.html?demo=1');
    await demo.getByText('怎麼提問才能得到更有用的答案？', {exact: true}).last().waitFor();
    await demo.close();

    // The browser popup targets the active page, unlike opening popup.html as a tab.
    const [chatTab] = await worker.evaluate(url => chrome.tabs.query({url}), chat.url());
    await worker.evaluate(id => chrome.tabs.update(id, {active:true}), chatTab.id);
    await popup.locator('#start-visual-capture').evaluate(button => button.click());
    const panel = chat.locator('#gpt-exporter-visual-capture');
    await panel.waitFor();
    assert.equal(await panel.locator('#save').innerText(), translate('zh-TW', '保存当前帧'));
    const settings = await browser.newPage();
    await settings.goto(base + 'popup.html');
    await settings.locator('#interface-language').selectOption('de');
    await chat.waitForFunction(() => document.querySelector('#gpt-exporter-visual-capture')?.lang === 'de');
    assert.equal(await panel.locator('#save').innerText(), translate('de', '保存当前帧'));
    await settings.locator('#interface-language').selectOption('zh-TW');
    await chat.waitForFunction(() => document.querySelector('#gpt-exporter-visual-capture')?.lang === 'zh-TW');
    assert.equal(await panel.locator('#save').innerText(), '儲存目前影格');
    await panel.locator('#close').click();

    await chat.locator('#gpt-exporter-menu-toggle').click();
    const before = await worker.evaluate(async () => (await chrome.downloads.search({})).map(item => item.id));
    await chat.locator('#gpt-exporter-selection-menu [data-preset="all"]').click();
    const quickStatus = translate('zh-TW', '已导出 {0} 条消息为 PDF{1}。').replace('{0}', '2').replace('{1}', '');
    await chat.waitForFunction(expected => document.querySelector('#gpt-exporter-launcher')
      ?.shadowRoot?.querySelector('.status').textContent === expected, quickStatus);
    const quickFile = await worker.evaluate(async previous => (await chrome.downloads.search({state:'complete'}))
      .find(item => !previous.includes(item.id)), before);
    assert.ok(quickFile, 'quick PDF download is marked as complete');
    assert.equal(fs.readFileSync(quickFile.filename).subarray(0, 5).toString(), '%PDF-');
    fs.copyFileSync(quickFile.filename, path.join(out, 'zh-TW-quick.pdf'));
    assert.deepEqual(errors, []);
    console.log('Default English, all nine languages, saved preference, error states and capture verified: ' + out);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
