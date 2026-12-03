# AI Conversation Exporter

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.es.md">Español</a> ·
  <strong>日本語</strong> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

AI との会話を、読み返しやすい文書に。AI Conversation Exporter は、会話をブラウザー内で書き出せる Chrome／Edge 向けのオープンソース拡張機能です。

## プレビュー

[![リーダーで必要なメッセージを選択し、数式、Mermaid、SVG の表示を確認できます。](../screenshots/reader-rendered-visuals-en.png)](../screenshots/reader-rendered-visuals-en.png)

**1.** リーダーで必要なメッセージを選択し、数式、Mermaid、SVG の表示を確認できます。

[![実際の PDF のページ割りを見ながら、文字サイズ、余白の密度、用紙サイズ、縦向き／横向きを調整できます。](../screenshots/pdf-layout-preview-en.png)](../screenshots/pdf-layout-preview-en.png)

**2.** 実際の PDF のページ割りを見ながら、文字サイズ、余白の密度、用紙サイズ、縦向き／横向きを調整できます。

*展開済みの拡張機能と合成データを使い、Chromium で撮影しました。*

初期設定の表示言語は英語です。ツールバーの拡張機能を開き、**Language** から表示言語を変更できます。スクリーンショットは英語表示です。

## 主な機能

- **PDF のレイアウトを調整。** ページ割りを確認してからダウンロードできます。ダウンロードされる PDF はプレビューと同じで、本文を検索できます。
- **数式と図表を保存。** 対応する LaTeX、Mermaid、SVG、画像を保存できます。対応するインタラクティブな図表は静止画になります。
- **書き出し形式と対応サービス。** PDF、Markdown、HTML、TXT、JSON、CSV。Claude、Gemini、Grok、ChatGPT、Qwen、DeepSeek、Kimi、Doubao（豆包） に対応しています。

## ソースコードからのインストール

Chromium 114 以降の Chrome／Edge が必要です。Node.js、ビルド、AI Conversation Exporter アカウント、API キーは不要です。

1. リポジトリをクローンします。

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. `chrome://extensions` または `edge://extensions` を開き、デベロッパー モードをオンにします。「パッケージ化されていない拡張機能を読み込む」を選び、`extension/` を指定します。
3. 会話ページを再読み込みして **選択** を押します。右側のメニューの **すべて**、**質問**、**回答** から、既定の設定で PDF を直接ダウンロードできます。

## プライバシーと制限

書き出しと変換はブラウザー内で完結し、外部の変換サーバーに会話を送信しません。ChatGPT の構造化データが取得できる場合は会話の分岐を選べます。ページから取得した一部のデータしかない場合はその旨を表示します。他のサービスでは、読み込み済みで認識できるメッセージのみが対象です。自動変換に対応していないウィジェットは手動で一画面ずつ取り込めます。

[バージョン履歴](../../README.md#version-history) · [対応サービスの詳細](../platforms.md) · [アーキテクチャ](../architecture.md) · [MIT ライセンス](../../LICENSE)
