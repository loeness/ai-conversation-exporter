# AI Conversation Exporter

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ja.md">日本語</a> ·
  <strong>한국어</strong> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

AI 대화를 보기 좋고 다시 읽기 쉬운 문서로 바꿉니다. AI Conversation Exporter는 내보내기를 브라우저 안에서 처리하는 Chrome·Edge용 오픈 소스 확장 프로그램입니다.

## 미리보기

[![리더에서 내보낼 메시지를 고르고 수식, Mermaid 다이어그램, SVG가 어떻게 표시되는지 확인할 수 있습니다.](../screenshots/reader-rendered-visuals-en.png)](../screenshots/reader-rendered-visuals-en.png)

**1.** 리더에서 내보낼 메시지를 고르고 수식, Mermaid 다이어그램, SVG가 어떻게 표시되는지 확인할 수 있습니다.

[![PDF의 실제 페이지 나눔을 확인하며 글자 크기, 배치 밀도, 용지 크기, 세로·가로 방향을 조정합니다.](../screenshots/pdf-layout-preview-en.png)](../screenshots/pdf-layout-preview-en.png)

**2.** PDF의 실제 페이지 나눔을 확인하며 글자 크기, 배치 밀도, 용지 크기, 세로·가로 방향을 조정합니다.

*Chromium에서 압축해제된 확장 프로그램을 불러와 합성 대화로 촬영했습니다.*

기본 표시 언어는 영어입니다. 확장 프로그램 팝업의 **Language** 메뉴에서 언어를 변경할 수 있습니다. 스크린샷은 영어 화면입니다.

## 주요 기능

- **PDF 레이아웃 조정.** 내보낼 메시지를 선택하고 페이지 구성을 조정합니다. 다운로드한 파일은 미리보기와 같으며 본문을 검색할 수 있습니다.
- **수식과 그림.** 지원되는 LaTeX, Mermaid, SVG 및 이미지를 저장합니다. 지원되는 대화형 차트는 정지 이미지로 내보냅니다.
- **지원 형식과 서비스.** PDF, Markdown, HTML, TXT, JSON, CSV로 내보낼 수 있습니다. Claude, Gemini, Grok, ChatGPT, Qwen, DeepSeek, Kimi, Doubao(豆包)을 지원합니다.

## 소스 코드에서 설치

Chromium 114 이상 기반의 Chrome 또는 Edge가 필요합니다. Node.js나 빌드 과정, AI Conversation Exporter 계정 또는 API 키는 필요 없습니다.

1. 저장소를 복제합니다.

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. `chrome://extensions` 또는 `edge://extensions`에서 개발자 모드를 켭니다. 압축해제된 확장 프로그램을 로드하는 버튼을 눌러 `extension/` 폴더를 선택합니다.
3. 대화 페이지를 새로고침하고 **선택**를 눌러 리더를 엽니다. 오른쪽의 **모두**, **질문**, **답변**를 선택하면 기본 설정으로 PDF를 바로 다운로드합니다.

## 개인정보 보호 및 제한 사항

변환과 내보내기는 브라우저 안에서 처리되며 대화는 별도의 변환 서버로 전송되지 않습니다. ChatGPT의 구조화된 대화 데이터를 가져올 수 있으면 분기를 선택할 수 있습니다. 웹페이지에 표시된 내용만 읽는 경우 일부 데이터라는 표시가 나옵니다. 다른 서비스에서는 이미 로드되어 있고 확장 프로그램이 인식한 메시지만 처리합니다. 자동 변환을 지원하지 않는 위젯은 화면에서 정지 이미지로 직접 캡처할 수 있습니다.

[버전 기록](../../README.md#version-history) · [플랫폼 호환성](../platforms.md) · [아키텍처](../architecture.md) · [MIT 라이선스](../../LICENSE)
