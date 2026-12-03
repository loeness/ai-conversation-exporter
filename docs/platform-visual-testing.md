# Claude, Gemini, and Grok visual validation

Each provider runs the same three mixed-visual workloads in Windows Chromium, with its own message DOM structure. The browser loads the unpacked extension and routes all conversation and media requests to synthetic fixtures. The test does **not** sign in to a live account or call a model API.

| Round | Messages | TeX formulas | Origin-clean raster images | Other visuals in every round |
| --- | ---: | ---: | ---: | --- |
| Mixed visual load | 16 | 8 | 4 | Five Mermaid families, authored and inline SVG, four SVG chart types, monospaced text diagrams, and four manual captures |
| Long conversation | 80 | 32 | 12 | Same set |
| Peak load | 198 | 84 | 20 | Same set |

## Result

All nine runs passed the checks below. Each provider produced 5, 14, and 48 pages in the three rounds, with 27, 59, and 119 image draws respectively. The downloaded PDF matched the preview in every run.

## What is actually checked

- **Mermaid:** flowchart, sequence, class, state, and Gantt diagrams, including a plain HTML `data-language` marker. PDF excludes Mermaid `timeline` blocks by design.
- **SVG and charts:** authored and safely recognized, labeled inline SVG; portable line, bar, pie, and scatter examples. These checks do not infer support for a provider's unpublished interactive chart payload.
- **Images and math:** PNG, JPEG, WebP, the first frame of GIF, and TeX carried in provider-style math markup. The browser's pixel-access boundary is respected: a fixture image displayed cross-origin without CORS is not copied or fetched again.
- **Manual visual capture:** visible Canvas, WebGL, an embedded frame, and an SVG widget become still images, not live widgets. Capturing a visible frame is separate from automatic export.
- **Output:** the reader displays the expected visuals; the real downloaded PDF is byte-identical to the preview. Tests check searchable transcript markers, expected graphics, and whether images stay inside the page.

Earlier messages, hidden branches, private attachment URLs, unexposed math source, and site-specific widgets can still differ between platforms. These tests do not establish full account-level parity with ChatGPT.

## Reproduce locally

```sh
npm ci
npx playwright install chromium
python -m pip install pypdf pypdfium2 pillow
npm run test:multi-platform-visuals
```

Evidence is written to `test-results/multi-platform-visual-stress-*/summary.json`. The harness grants screenshot access **only to a temporary test copy** of the extension; production permissions are unchanged.
