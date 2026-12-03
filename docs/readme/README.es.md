# AI Conversation Exporter

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <strong>Español</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

Convierte conversaciones de IA en PDF bien maquetados y archivos reutilizables. AI Conversation Exporter es una extensión de código abierto para Chrome y Edge que procesa las exportaciones en tu navegador.

## En acción

[![El lector permite seleccionar mensajes y comprobar cómo se muestran las fórmulas, los diagramas Mermaid y los SVG.](../screenshots/reader-rendered-visuals-en.png)](../screenshots/reader-rendered-visuals-en.png)

**1.** El lector permite seleccionar mensajes y comprobar cómo se muestran las fórmulas, los diagramas Mermaid y los SVG.

[![Vista previa del PDF real: ajusta el tamaño de letra, la densidad, el papel y la orientación antes de descargarlo.](../screenshots/pdf-layout-preview-en.png)](../screenshots/pdf-layout-preview-en.png)

**2.** Vista previa del PDF real: ajusta el tamaño de letra, la densidad, el papel y la orientación antes de descargarlo.

*Capturas de la extensión ejecutada en Chromium con una conversación sintética.*

La interfaz está en inglés de forma predeterminada. Puedes cambiar el idioma desde el menú **Language** de la extensión. Las capturas muestran la interfaz en inglés.

## Funciones principales

- **PDF a tu medida.** Elige mensajes y ajusta la maquetación. El PDF descargado coincide con la vista previa paginada y su texto se puede buscar.
- **Fórmulas y diagramas.** Conserva LaTeX, Mermaid, SVG e imágenes compatibles. Los componentes interactivos admitidos se exportan como una imagen estática.
- **Archivos reutilizables.** Exporta a PDF, Markdown, HTML, TXT, JSON o CSV desde Claude, Gemini, Grok, ChatGPT, Qwen, DeepSeek, Kimi y Doubao.

## Instalación desde el código fuente

Se requiere Chrome o Edge basado en Chromium 114 o posterior. No hace falta Node.js, compilar el código, crear una cuenta de AI Conversation Exporter ni usar una clave API.

1. Clona el repositorio.

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. Abre `chrome://extensions` o `edge://extensions`, activa el modo de desarrollador y selecciona **Cargar descomprimida**. Elige la carpeta `extension/` del repositorio.
3. Recarga la página de la conversación. **Seleccionar** abre el lector; **Todo**, **Preguntas** y **Respuestas** descargan directamente un PDF con el diseño predeterminado.

## Privacidad y límites

El navegador genera y convierte los archivos sin enviar la conversación a un servidor de conversión externo. En ChatGPT puedes elegir ramas si el historial estructurado está disponible; si solo se puede leer el contenido de la página, el lector marca los datos como parciales. En los otros servicios solo se leen los mensajes ya cargados y reconocidos. Si un componente interactivo no es compatible, captura manualmente el estado visible.

[Historial de versiones](../../README.md#version-history) · [Compatibilidad por plataforma](../platforms.md) · [Arquitectura](../architecture.md) · [Licencia MIT](../../LICENSE)
