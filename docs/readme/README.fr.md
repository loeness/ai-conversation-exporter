# AI Conversation Exporter

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a> ·
  <strong>Français</strong> ·
  <a href="README.de.md">Deutsch</a>
</p>

Transformez vos conversations avec une IA en PDF soignés ou en fichiers réutilisables. AI Conversation Exporter est une extension libre pour Chrome et Edge qui traite les exports dans votre navigateur.

## Aperçu de l’extension

[![Le lecteur permet de sélectionner les messages et de vérifier le rendu des formules, des diagrammes Mermaid et des SVG.](../screenshots/reader-rendered-visuals-en.png)](../screenshots/reader-rendered-visuals-en.png)

**1.** Le lecteur permet de sélectionner les messages et de vérifier le rendu des formules, des diagrammes Mermaid et des SVG.

[![Aperçu du PDF paginé : réglez la taille du texte, l’espacement, le format et l’orientation avant le téléchargement.](../screenshots/pdf-layout-preview-en.png)](../screenshots/pdf-layout-preview-en.png)

**2.** Aperçu du PDF paginé : réglez la taille du texte, l’espacement, le format et l’orientation avant le téléchargement.

*Captures réalisées dans Chromium avec l’extension décompressée et une conversation fictive.*

L’interface est en anglais par défaut. Utilisez le menu **Language** de l’extension pour choisir sa langue. Les captures montrent l’interface en anglais.

## Fonctionnalités

- **PDF personnalisable.** Sélectionnez les messages et ajustez la mise en page. Le fichier téléchargé correspond à l’aperçu paginé et son texte reste consultable par recherche.
- **Formules et illustrations.** Retrouvez dans vos exports les formules LaTeX, les diagrammes Mermaid, les SVG et les images compatibles. Les éléments interactifs pris en charge deviennent des images fixes.
- **Formats réutilisables.** Exportez au format PDF, Markdown, HTML, TXT, JSON ou CSV depuis Claude, Gemini, Grok, ChatGPT, Qwen, DeepSeek, Kimi et Doubao.

## Installation depuis le code source

Chrome ou Edge basé sur Chromium 114 ou ultérieur est requis. Aucun compte AI Conversation Exporter, aucune clé API, aucune compilation et aucune installation de Node.js ne sont nécessaires.

1. Clonez le dépôt.

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. Ouvrez `chrome://extensions` ou `edge://extensions`, activez le mode développeur et chargez l’extension non empaquetée en sélectionnant le dossier `extension/` du dépôt.
3. Rechargez la conversation. **Sélectionner** ouvre le lecteur. Les options **Tout**, **Questions** et **Réponses** téléchargent directement un PDF avec la mise en page par défaut.

## Confidentialité et limites

Le rendu et la conversion s’effectuent dans le navigateur, sans serveur d’export tiers. Dans ChatGPT, vous pouvez choisir une branche si l’historique structuré est accessible ; à défaut, les données lues sur la page sont signalées comme partielles. Sur les autres plateformes, seuls les messages déjà chargés et reconnus sont lus. Pour un élément interactif non pris en charge, capturez manuellement l’état affiché.

[Historique des versions](../../README.md#version-history) · [Compatibilité des plateformes](../platforms.md) · [Architecture](../architecture.md) · [Licence MIT](../../LICENSE)
