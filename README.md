<p align="center">
  <img src="extension/icons/icon128.png" alt="" width="76">
</p>

<h1 align="center">GptExporter</h1>

<p align="center"><strong>Turn AI conversations into polished PDFs, without leaving your browser.</strong></p>

<p align="center">
  <strong>English</strong> ·
  <a href="docs/readme/README.zh-CN.md">简体中文</a> ·
  <a href="docs/readme/README.es.md">Español</a> ·
  <a href="docs/readme/README.ja.md">日本語</a> ·
  <a href="docs/readme/README.ko.md">한국어</a> ·
  <a href="docs/readme/README.ru.md">Русский</a> ·
  <a href="docs/readme/README.fr.md">Français</a> ·
  <a href="docs/readme/README.de.md">Deutsch</a>
</p>

<p align="center">
  <a href="https://github.com/loeness/GptExporter/actions/workflows/check.yml"><img src="https://github.com/loeness/GptExporter/actions/workflows/check.yml/badge.svg" alt="Source checks"></a>
  <a href="LICENSE">MIT license</a> · <a href="#version-history">v1.6.0</a> · Chrome &amp; Edge
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#see-it-in-action">Screenshots</a> ·
  <a href="#compatibility-and-limits">Compatibility</a> ·
  <a href="#development">Development</a>
</p>

GptExporter is a local-first browser extension. Choose the messages you want, adjust the layout, and preview the exact pages before downloading. Supported diagrams, charts, images, and math travel with the conversation.

## See it in action

<p align="center">
  <a href="docs/screenshots/conversation-reader.png"><img src="docs/screenshots/conversation-reader.png" alt="The GptExporter reader showing message selection on the left and a conversation with a formula, a Mermaid flowchart, and inline SVG on the right" width="1200"></a>
</p>

**1. Build the export in the reader.** Pick messages or a ChatGPT branch and check the rendered math and diagrams alongside the text.

<p align="center">
  <a href="docs/screenshots/pdf-layout-preview.png"><img src="docs/screenshots/pdf-layout-preview.png" alt="Actual PDF pagination preview with font size, density, paper size, orientation, and Mermaid and SVG options above the document" width="1120"></a>
</p>

**2. Tune the PDF before saving.** Adjust typography and spacing over the real paginated document. Download saves the same file you previewed.

*Captured from the unpacked extension running locally in Chromium with a synthetic cache-performance conversation. The screenshots show the default English interface.*

## What it does

| Feature | What you can do |
| --- | --- |
| **PDF layout** | Set body text to 8–13 pt, choose compact, standard, or roomy spacing, and select A4 or Letter in portrait or landscape. Text remains searchable. |
| **Math and diagrams** | Export typeset formulas, supported SVG and Mermaid, code blocks, and text diagrams. Supported charts and interactive widgets become static images; a widget keeps its saved or default state. |
| **Message selection** | Export individual messages or the selected conversation. When ChatGPT returns a structured conversation tree, switch branches or inspect all returned branches. |
| **Quick PDF** | Open the menu beside **Select** and click **All**, **Questions** (user messages), or **Answers** (assistant messages) to download using the default layout. |
| **Reusable formats** | Export to PDF, Markdown, HTML, TXT, JSON, or CSV. Offline HTML can include images and diagrams; Markdown and JSON preserve available formula and Mermaid source. |
| **Manual capture** | If a widget cannot be converted automatically, select its visible area and save the current frame. This also works for visible Canvas content and embedded pages. |

## Quick start

**Requirements:** Chrome or Edge, based on Chromium 114 or later. No Node.js, build step, GptExporter account, or API key is required to use the extension. It is distributed as source.

1. Clone the repository:

   ```sh
   git clone https://github.com/loeness/GptExporter.git
   ```

2. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select the repository’s **`extension/`** folder.
3. Refresh an open conversation on a supported site and click **Select**. Choose your messages and format. For PDF, adjust the preview and then download.

To change the interface language, open the extension from the browser toolbar and use **Export settings → Language**. English is the default; all eight README languages are available. This setting changes the interface, not the original conversation content.

To update an unpacked installation, run `git pull --ff-only` in the checkout. Reload the extension from the browser’s extensions page and refresh the conversation tab.

## Compatibility and limits

| Platform | What the extension can read |
| --- | --- |
| **ChatGPT** | Structured history returned for the open conversation, including available branches. If it falls back to the webpage, the reader labels the result as partial. Shared and temporary conversations depend on what the page makes available. |
| **Claude, Qwen, DeepSeek, Kimi, Gemini, Doubao, Grok** | Messages already loaded and recognized on the open page. Earlier messages may need to be loaded manually. Original media availability varies by platform. |

See the [platform matrix](docs/platforms.md) for supported domains and details. GptExporter is not an account-wide backup. It cannot recover deleted or inaccessible messages, expired attachments, or every interactive widget.

PDF includes compatible standalone SVG and Mermaid by default. Supported Mermaid types include flowcharts, sequence, class, state, and Gantt diagrams. Mermaid `timeline` blocks are excluded. For an unsupported widget, open the toolbar popup on the source tab and use **Capture charts and demos** → **Save current frame**.

## Privacy

Rendering, file generation, and manual cropping run in the browser. There is no GptExporter conversion server, telemetry, or payment system. The extension uses the open ChatGPT session to request available conversation data and media from their source. Preview data is held in browser-session storage; local storage holds preferences. For the permissions and data flow, see [architecture](docs/architecture.md) and the [Chinese reference](docs/readme/README.zh-CN.md).

## Version history

| Version | Highlights |
| --- | --- |
| **1.6.0** | English by default, with eight interface languages in the extension settings. The choice is saved locally and applied to the launcher, reader, PDF preview, and capture panel. |
| **1.5.1** | Standalone SVG in the reader; broader SVG, Mermaid, and native-chart support in PDF; reliable quick export for supported visual cards; better pagination for short comparisons; aligned monospaced diagrams; three mixed visual stress rounds. |
| **1.5.0** | Automatic preview of selected ChatGPT images; chat layout and filtering for PDF; toolbar export preferences and optional copying for non-PDF formats. |
| **1.4.2** | Renamed the extension to AI Conversation Exporter. |
| **1.4.1** | Fixed the launcher on `kimi.ai` and `www.kimi.ai` pages. |
| **1.4.0** | Added Claude, Qwen, DeepSeek, Kimi, Gemini, Doubao, and Grok and refined the dropdown control. |
| **1.3.0** | Made SELECT open the reader directly and added quick PDF for all messages, questions, or answers. |
| **1.2.0** | Added the split SELECT control, a scope menu, and per-message selection. |
| **1.1.0** | Added ChatGPT conversation trees, shared and temporary conversation support, embedded media, math, Mermaid, and locally generated PDF. |
| **1.0.0** | First ChatGPT reader with selectable messages, five file formats, and browser printing. |

## Development

Node.js 22 or later is needed for development, not for installing the extension.

```sh
npm ci
npm run check
npm test
```

Browser tests use a separate Playwright Chromium profile and synthetic conversations. The full PDF checks require Python, `pypdf`, `pypdfium2`, and Pillow.

```sh
npx playwright install chromium
python -m pip install pypdf pypdfium2 pillow
npm run test:i18n
npm run test:visual-stress
node scripts/capture-readme.cjs
```

The stress suite checks the reader and both PDF paths at 8, 80, and 198 messages. For more targeted suites, see [package.json](package.json). The source-check workflow runs validation and unit tests; browser and PDF suites can be run locally. When changing rendering dependencies, use `npm run build:vendor` to regenerate local bundles and notices. Dependencies and font sources are recorded in [vendor provenance](extension/vendor/provenance.json).

GptExporter is independent and is not affiliated with the AI services it supports. Released under the [MIT license](LICENSE).
