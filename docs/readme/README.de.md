# AI Conversation Exporter

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.fr.md">Français</a> ·
  <strong>Deutsch</strong>
</p>

Exportiere KI-Unterhaltungen als ansprechend gesetzte PDFs oder zur Weiterverarbeitung. AI Conversation Exporter ist eine Open-Source-Erweiterung für Chrome und Edge, die direkt im Browser arbeitet.

## Vorschau

[![In der Leseansicht lassen sich Nachrichten auswählen und Formeln, Mermaid-Diagramme und SVGs prüfen.](../screenshots/reader-rendered-visuals-en.png)](../screenshots/reader-rendered-visuals-en.png)

**1.** In der Leseansicht lassen sich Nachrichten auswählen und Formeln, Mermaid-Diagramme und SVGs prüfen.

[![Vorschau des paginierten PDFs mit Einstellungen für Schriftgröße, Layoutdichte, Papierformat und Seitenausrichtung.](../screenshots/pdf-layout-preview-en.png)](../screenshots/pdf-layout-preview-en.png)

**2.** Vorschau des paginierten PDFs mit Einstellungen für Schriftgröße, Layoutdichte, Papierformat und Seitenausrichtung.

*Aufgenommen in Chromium mit der entpackten Erweiterung und einem synthetischen Gespräch.*

Die Erweiterung ist standardmäßig auf Englisch eingestellt. Die Sprache lässt sich im Menü **Language** der Erweiterung ändern. Die Screenshots zeigen die englische Oberfläche.

## Funktionen

- **Flexibles PDF-Layout.** Wähle Nachrichten und passe die Seitengestaltung an. Die heruntergeladene PDF-Datei entspricht der Seitenvorschau, und ihr Text bleibt durchsuchbar.
- **Formeln und Grafiken.** LaTeX-Formeln, Mermaid-Diagramme, unterstützte SVGs und Bilder bleiben erhalten. Unterstützte interaktive Grafiken werden als Standbilder exportiert.
- **Dateiformate.** Exportiere aus Claude, Gemini, Grok, ChatGPT, Qwen, DeepSeek, Kimi und Doubao als PDF, Markdown, HTML, TXT, JSON oder CSV.

## Installation aus dem Quellcode

Voraussetzung ist Chrome oder Edge auf Basis von Chromium 114 oder neuer. Node.js, ein Build-Schritt, ein AI Conversation Exporter-Konto und ein API-Schlüssel sind nicht erforderlich.

1. Klone das Repository.

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. Öffne `chrome://extensions` oder `edge://extensions`, aktiviere den Entwicklermodus und lade den Ordner `extension/` als entpackte Erweiterung.
3. Lade die Gesprächsseite neu. **Auswählen** öffnet die Leseansicht. **Alle**, **Fragen** oder **Antworten** laden ein PDF im Standardlayout herunter.

## Datenschutz und Einschränkungen

Darstellung und Konvertierung erfolgen im Browser, ohne externen Exportserver. In ChatGPT kannst du Gesprächszweige auswählen, wenn der strukturierte Verlauf verfügbar ist. Liest die Erweiterung stattdessen die Seite aus, markiert sie die Daten als unvollständig. Andere Plattformen liefern nur bereits geladene und erkannte Nachrichten. Nicht unterstützte interaktive Elemente kannst du manuell als Standbild erfassen.

[Versionsverlauf](../../README.md#version-history) · [Plattformkompatibilität](../platforms.md) · [Architektur](../architecture.md) · [MIT-Lizenz](../../LICENSE)
