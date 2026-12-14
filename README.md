<p align="center">
  <img src="extension/icons/icon128.png" alt="" width="76">
</p>

<h1 align="center">AI Conversation Exporter</h1>

<p align="center"><strong>Turn AI conversations into polished PDFs, without leaving your browser.</strong></p>

<p align="center">
  <strong>English</strong> ·
  <a href="docs/readme/README.zh-CN.md">简体中文</a> ·
  <a href="docs/readme/README.zh-TW.md">繁體中文</a> ·
  <a href="docs/readme/README.es.md">Español</a> ·
  <a href="docs/readme/README.ja.md">日本語</a> ·
  <a href="docs/readme/README.ko.md">한국어</a> ·
  <a href="docs/readme/README.ru.md">Русский</a> ·
  <a href="docs/readme/README.fr.md">Français</a> ·
  <a href="docs/readme/README.de.md">Deutsch</a>
</p>

<p align="center">
  <a href="https://github.com/loeness/ai-conversation-exporter/actions/workflows/check.yml"><img src="https://github.com/loeness/ai-conversation-exporter/actions/workflows/check.yml/badge.svg" alt="Source checks"></a>
  <a href="LICENSE">MIT license</a> · <a href="#version-history">v1.7.0</a> · Chrome &amp; Edge
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#see-it-in-action">Screenshots</a> ·
  <a href="#what-it-does">Supported visuals</a> ·
  <a href="#compatibility-and-limits">Compatibility</a> ·
  <a href="#development">Development</a>
</p>

AI Conversation Exporter is a local-first browser extension. Choose the messages you want, adjust the layout, and preview the exact pages before downloading. Supported diagrams, charts, images, and math travel with the conversation.

## See it in action

<p align="center">
  <a href="docs/screenshots/reader-rendered-visuals-en.png"><img src="docs/screenshots/reader-rendered-visuals-en.png" alt="English AI Conversation Exporter reader showing message selection, a typeset equation, a Mermaid request flowchart, standalone SVG cards, and a native bar chart" width="1200"></a>
</p>

**1. Build the export in the reader.** Pick messages or a ChatGPT branch and check the rendered equation, Mermaid flowchart, SVG cards, and native bar chart alongside the text.

<p align="center">
  <a href="docs/screenshots/pdf-layout-preview-en.png"><img src="docs/screenshots/pdf-layout-preview-en.png" alt="English PDF pagination preview with controls for font size, density, paper size, orientation, and Mermaid and SVG inclusion" width="1120"></a>
</p>

**2. Tune the PDF before saving.** Check the same visuals in the paginated document and adjust the layout. Download saves the same file you previewed.

*Captured from the unpacked extension running locally in Chromium with a synthetic API-latency conversation. The screenshots show the default English interface.*

## What it does

**Render charts and diagrams in the reader, then carry them into the PDF.** Ordinary conversation text stays searchable. The visuals below are handled differently depending on what the source makes available.

| Visual | Render and export behavior |
| --- | --- |
| **Mermaid** | Flowcharts, sequence diagrams, class diagrams, state diagrams, and Gantt charts render in the reader and can be included in PDF. Compatible Mermaid and SVG are included by default; use the PDF preview checkbox to omit those diagrams. Mermaid `timeline` blocks are not included in PDF. |
| **Standalone SVG** | Compatible SVG drawings, such as diagrams, annotated illustrations, and cards, render inline and can be embedded as static visuals in PDF. This is not an editable SVG export. |
| **Native ChatGPT charts** | Recognized **line, bar, pie, and scatter** chart data is redrawn locally and included as a static chart in PDF. |
| **Supported interactive visuals** | Supported widgets, including selected max-flow and slider demos, can be represented by a **single saved or default state**. Export does not preserve live controls or animation. |
| **Images, math, and text diagrams** | Available PNG, JPEG, WebP, and GIF images can be embedded; PDF uses a still image for GIFs. LaTeX formulas are typeset, and monospaced diagrams keep their alignment. |
| **Other visible widgets** | Use **Capture charts and demos → Save current frame** to bring a visible Canvas, WebGL demo, map, or embedded widget into the export as a static screenshot. This does not recreate the widget or its data. |

**Choose the output that matches your use case.** Use PDF for a paginated copy with the rendered visuals, or standalone HTML for an offline page that can embed supported visuals. Markdown and JSON preserve available Mermaid and formula source for reuse; TXT and CSV are text-oriented, not rendered copies.

The reader lets you pick individual messages and available ChatGPT branches. Set body text to **8–13 pt**, choose **compact, standard, or roomy** spacing, and use **A4 or Letter** in portrait or landscape. For a one-click PDF with the default layout, open the menu next to **Select** and choose **All**, **Questions**, or **Answers**.

## Quick start

**Requirements:** Chrome or Edge, based on Chromium 114 or later. No Node.js, build step, AI Conversation Exporter account, or API key is required to use the extension. It is distributed as source.

1. Clone the repository:

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, and choose **Load unpacked**. Select the repository’s **`extension/`** folder.
3. Refresh an open conversation on a supported site and click **Select**. Choose your messages and format. For PDF, adjust the preview and then download.

To change the interface language, open the extension from the browser toolbar and use **Export settings → Language**. English is the default; all nine README languages are available. This setting changes the interface, not the original conversation content.

To update an unpacked installation, run `git pull --ff-only` in the checkout. Reload the extension from the browser’s extensions page and refresh the conversation tab.

## Compatibility and limits

| Platform | What the extension can read |
| --- | --- |
| **Claude, Gemini, Grok** | Reads recognized messages already loaded in the conversation. Supported diagrams and math render locally; loaded images are embedded when the browser allows pixel access. Earlier messages may need to be loaded manually. |
| **ChatGPT** | Structured history returned for the open conversation, including available branches. Standard shares (`/share/…`) and Codex shares (`/s/cx_…`) can be opened directly. For Codex shares, wait for the messages to load, then click **Select**. Temporary conversations depend on what the page makes available. The reader marks page-only exports as partial because earlier turns may be missing. |
| **Qwen, DeepSeek, Kimi, Doubao** | Reads recognized messages currently loaded on the page. Media availability varies by provider. |

See the [platform matrix](docs/platforms.md) for supported domains and details. AI Conversation Exporter is not an account-wide backup. It cannot recover deleted or inaccessible messages, expired attachments, or every interactive widget.

The [Claude, Gemini, and Grok validation matrix](docs/platform-visual-testing.md) records what passed in local Chromium with synthetic conversations. It does not imply access to complete account history, alternate branches, or signed-in site features that were not tested. Diagram and media availability depends on what the original platform exposes. See [What it does](#what-it-does) for the renderable types and the manual capture fallback.

### Export a shared conversation

Open the shared link, wait for the replies to appear, then click **Select**. Check the first and last messages in the reader before downloading a PDF. If you see a sign-in or verification screen, complete it in the original tab first.

| Shared page | Chromium verification |
| --- | --- |
| ChatGPT standard shares and Codex short links | Both opened in the reader. The Codex sample exported five exchanges with all ten code blocks preserved in the preview. |
| Gemini, Kimi, Qwen, DeepSeek and Doubao | Public samples opened in the reader and downloaded as PDFs. Only messages loaded on the page are available. |
| Claude and Grok | Site verification blocked the live checks. Synthetic share URLs passed with ordinary chat markup. Their public layouts remain unverified. |

See the [shared-page test notes](docs/platforms.md#分享链接验证) for sample counts and limitations.

## Privacy

Rendering, file generation, and manual cropping run in the browser. There is no AI Conversation Exporter conversion server, telemetry, or payment system. The extension uses the open ChatGPT session to request available conversation data and media from their source. Preview data is held in browser-session storage; local storage holds preferences. For the permissions and data flow, see [architecture](docs/architecture.md) and the [Chinese reference](docs/readme/README.zh-CN.md).

## Version history

| Version | Highlights |
| --- | --- |
| **Unreleased** | Fixed missing conversations on ChatGPT Codex short links. Added shared-page layouts for Gemini, Kimi, Qwen, DeepSeek and Doubao. [Verification details](#export-a-shared-conversation) |
| **1.7.0** | Renamed to AI Conversation Exporter. Strengthened the Claude, Gemini, and Grok export paths: labeled inline SVG, Mermaid language metadata, and origin-clean images already loaded on the page. |
| **1.6.2** | Reorganized extension modules and test suites without changing the installation path. Added contributor documentation and automated Chromium checks. |
| **1.6.1** | Added Traditional Chinese (繁體中文) to the extension and README. English remains the default. |

See [CHANGELOG.md](CHANGELOG.md) for earlier versions.

## Development

Node.js 22 or later is needed for development, not for installing the extension. Start with the [contributor guide](CONTRIBUTING.md) for the source layout and development workflow, or browse the [documentation index](docs/README.md).

```sh
npm ci
npm run check
npm test
```

Browser tests use a separate Playwright Chromium profile and synthetic conversations. The full PDF checks require Python, `pypdf`, `pypdfium2`, and Pillow.

```sh
npx playwright install chromium
npm run test:integration
```

For the full visual stress suite, install the optional PDF test dependencies:

```sh
python -m pip install pypdf pypdfium2 pillow
npm run test:visual-stress
npm run test:multi-platform-visuals
node scripts/capture-readme.cjs
```

The stress suite checks the reader and both PDF paths at 8, 80, and 198 messages. For more targeted suites, see [package.json](package.json). The source-check workflow runs validation, unit tests, and Chromium integration tests. The full PDF and provider stress suites can also be run locally. When changing rendering dependencies, use `npm run build:vendor` to regenerate local bundles and notices. Dependencies and font sources are recorded in [vendor provenance](extension/vendor/provenance.json).

AI Conversation Exporter is independent and is not affiliated with the AI services it supports. Released under the [MIT license](LICENSE).
