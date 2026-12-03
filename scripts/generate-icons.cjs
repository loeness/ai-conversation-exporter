'use strict';

// Generate the Chromium action/management and README PNGs from one SVG.
// Install development dependencies and Chromium before running this script.
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const icons = path.resolve(__dirname, '..', 'extension', 'icons');

async function main() {
  const svg = await fs.readFile(path.join(icons, 'brand.svg'));
  const dataUrl = 'data:image/svg+xml;base64,' + svg.toString('base64');
  const browser = await chromium.launch({ channel: 'chromium', headless: true });
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    for (const size of [16, 32, 48, 128]) {
      const png = await page.evaluate(async ({ dataUrl, size }) => {
        const image = new Image();
        image.src = dataUrl;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        canvas.getContext('2d').drawImage(image, 0, 0, size, size);
        return canvas.toDataURL('image/png').split(',')[1];
      }, { dataUrl, size });
      await fs.writeFile(path.join(icons, 'icon' + size + '.png'), Buffer.from(png, 'base64'));
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
