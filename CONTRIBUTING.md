# Contributing to AI Conversation Exporter

## Local development

AI Conversation Exporter ships as an unpacked extension. Install development tools only if you want to validate or modify the code.

1. Use Node.js 22 or later and run `npm ci` at the repository root.
2. In Chrome or Edge, enable developer mode, choose **Load unpacked**, and select `extension/`.
3. After changing extension files, reload the extension and refresh the conversation tab.

Do not load the repository root. `extension/` is the installation boundary and is usable without a build step.

## Navigate the repository

| Path | Responsibility |
| --- | --- |
| `extension/src/runtime/` | Service worker, conversation-page launcher, and offscreen export entry point |
| `extension/src/ui/` | Popup and reader controllers; entry HTML stays at the root of `extension/` |
| `extension/src/conversation/` | Platform registry, conversation extraction, and ChatGPT history and page bridge |
| `extension/src/rendering/` | Rich content, diagrams, native charts, and visual capture |
| `extension/src/export/` | Serialization, file settings, attachments, and PDF generation |
| `extension/src/i18n/` and `extension/locales/` | Language selection, checked-in generated bundle, and editable translation catalogs |
| `extension/vendor/` | Committed third-party bundles, fonts, licenses, and provenance |
| `scripts/` | Build and validation tools; vendor bundle entry points are in `scripts/vendor/` |
| `tests/unit/` and `tests/browser/` | Fast unit checks and real extension integration tests |
| [`docs/`](docs/README.md) | Project design, platform limits, and translated user guides |

## Validate a change

```sh
npm run check
npm test
npx playwright install chromium
npm run test:integration
```

After Chromium is installed, `npm run verify` runs those checks together. On Linux, use `npx playwright install --with-deps chromium` if browser system dependencies are missing. For diagram or export changes, also run the suites relevant to the change. Visual stress tests require Python, `pypdf`, `pypdfium2`, and Pillow:

```sh
python -m pip install pypdf pypdfium2 pillow
npm run test:visual-stress
npm run test:multi-platform-visuals
```

Browser tests run the unpacked extension against synthetic conversations in an isolated browser profile. Add a fixture for a new parser or renderer; do not commit chat histories, account data, or generated files from `test-results/`.

- After editing translations, run `npm run build:locales` and commit the regenerated bundle with the catalogs.
- For a deliberate vendor change, run `npm run build:vendor`; review the bundled files, licenses, and provenance together.
- Keep existing storage keys, browser permissions, accepted message senders, and the `extension/` installation path unchanged unless the change explicitly requires otherwise.

## Report or submit a change

Use the issue templates for bugs and proposals, and include only synthetic or redacted examples. For a pull request, describe the affected paths, what changed for the user, and the checks you ran. Refer to [SECURITY.md](SECURITY.md) for sensitive reports.
