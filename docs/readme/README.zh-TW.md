<p align="center">
  <img src="../../extension/icons/icon128.png" alt="" width="76">
</p>

<h1 align="center">AI Conversation Exporter</h1>

<p align="center"><strong>不用離開瀏覽器，就能把 AI 對話整理成版面清楚的 PDF。</strong></p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <strong>繁體中文</strong> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  <a href="https://github.com/loeness/ai-conversation-exporter/actions/workflows/check.yml"><img src="https://github.com/loeness/ai-conversation-exporter/actions/workflows/check.yml/badge.svg" alt="原始碼檢查"></a>
  <a href="../../LICENSE">MIT 授權</a> · <a href="../../README.md#version-history">v1.7.0</a> · Chrome &amp; Edge
</p>

<p align="center">
  <a href="#快速開始">快速開始</a> ·
  <a href="#實際畫面">實際畫面</a> ·
  <a href="#圖表與匯出格式">圖表與匯出格式</a> ·
  <a href="#相容性與限制">相容性與限制</a> ·
  <a href="#開發與測試">開發與測試</a>
</p>

AI Conversation Exporter 是一款在本機處理資料的瀏覽器擴充功能。你可以挑選要保留的訊息、調整版面，並在下載前核對實際分頁。支援的圖表、插圖、圖片與數學公式會隨對話一併匯出。

## 實際畫面

<p align="center">
  <a href="../screenshots/reader-rendered-visuals-en.png"><img src="../screenshots/reader-rendered-visuals-en.png" alt="AI Conversation Exporter 閱讀器的英文介面：左側可挑選訊息，右側顯示數學公式、Mermaid 流程圖、SVG 卡片和原生長條圖" width="1200"></a>
</p>

**1. 在閱讀器挑選匯出內容。** 勾選訊息或切換 ChatGPT 對話分支，並在文字旁確認公式、Mermaid 流程圖、SVG 卡片與原生長條圖是否正確呈現。

<p align="center">
  <a href="../screenshots/pdf-layout-preview-en.png"><img src="../screenshots/pdf-layout-preview-en.png" alt="PDF 分頁預覽的英文介面，可調整字級、版面疏密、紙張大小、方向，以及是否納入 Mermaid 與 SVG 圖" width="1120"></a>
</p>

**2. 確認 PDF 版面再儲存。** 在實際分頁中檢查同一批圖表，再依需要調整版面。下載的就是預覽中的檔案。

*畫面取自本機 Chromium 中載入的未封裝擴充功能，使用模擬 API 延遲的合成對話，未使用真實聊天內容。畫面採預設英文介面。*

## 圖表與匯出格式

| 類型 | 預覽與匯出方式 |
| --- | --- |
| **Mermaid** | 支援流程圖、循序圖、類別圖、狀態圖與甘特圖。相容的 Mermaid 和 SVG 預設納入 PDF，可在預覽裡取消勾選。Mermaid 的 `timeline` 時間軸不納入 PDF。 |
| **獨立 SVG** | 相容的圖解、標註插圖和卡片可直接在閱讀器顯示，並以靜態圖納入 PDF；不會匯出可編輯的 SVG 檔。 |
| **ChatGPT 原生圖表** | 可從受支援的資料在本機重繪折線圖、長條圖、圓餅圖和散佈圖，並以靜態圖納入 PDF。 |
| **互動元件** | 部分最大流與滑桿示範會以已儲存狀態或預設狀態呈現。每個元件只保留一個畫面，不保留互動或動畫。 |
| **圖片、公式和字元圖** | 可嵌入取得到的 PNG、JPEG、WebP 和 GIF。GIF 在 PDF 中以靜態圖呈現。LaTeX 會轉為排版後的公式，等寬字元圖可保留對齊。 |
| **其他可見元件** | 可在擴充功能中擷取 Canvas、WebGL、地圖或嵌入小工具的目前畫面。這是靜態截圖，不會重建小工具或它的資料。 |

文件正文在 PDF 中仍可搜尋。除了 PDF，也可匯出能嵌入支援圖像的離線 HTML。Markdown 和 JSON 保留可取得的 Mermaid 與公式原始碼；TXT 和 CSV 則適合存放文字資料。

閱讀器可逐則勾選訊息，也能切換 ChatGPT 提供的對話分支。PDF 可調整 **8–13 pt** 的正文字級、選擇緊湊、標準或寬鬆的版面，以及指定 **A4／Letter** 和直向／橫向紙張。若採用預設版面，可從 **Select** 旁的選單選取 **All／Questions／Answers**，直接下載 PDF。

## 快速開始

**需求：** 採用 Chromium 114 或更新版本的 Chrome 或 Edge。擴充功能以原始碼提供，使用時不需要 Node.js、建置步驟、AI Conversation Exporter 帳號或 API 金鑰。

1. 複製儲存庫：

   ```sh
   git clone https://github.com/loeness/ai-conversation-exporter.git
   ```

2. 開啟 `chrome://extensions` 或 `edge://extensions`，啟用開發人員模式。選擇載入未封裝的擴充功能，並指定儲存庫內的 **`extension/`** 資料夾。
3. 重新整理已開啟的受支援對話頁面，按下 **Select**，挑選要匯出的訊息與檔案格式。若要匯出 PDF，可先檢查預覽並調整版面，再下載。

預設介面是英文。在瀏覽器工具列點選擴充功能圖示，開啟 **Export settings → Language** 並選擇 **繁體中文**。切換後，**Select** 會顯示為 **選擇**，快速匯出的選項為 **全部／提問／回答**。語言偏好儲存在本機，不會翻譯原始對話。

更新已載入的擴充功能時，在儲存庫目錄執行 `git pull --ff-only`，接著在瀏覽器的擴充功能頁面重新載入 AI Conversation Exporter，最後重新整理對話頁面。

## 相容性與限制

| 平台 | 可讀取的內容 |
| --- | --- |
| **Claude、Gemini、Grok** | 讀取目前已載入且能辨識的訊息。支援的圖表和公式會在本機呈現；已載入且可由瀏覽器讀取像素的圖片可以嵌入。 |
| **ChatGPT** | 目前對話可取得的結構化歷史與分支。如果只能讀取頁面，閱讀器會標示為部分資料。分享對話與暫時對話的可用範圍取決於頁面提供的內容。 |
| **Qwen、DeepSeek、Kimi、豆包** | 讀取目前已載入且能辨識的訊息，媒體的可用性依平台而異。 |

支援的網域與細節請見[平台對照表](../platforms.md)。AI Conversation Exporter 不是整個帳號的備份工具，無法復原已刪除的訊息、無權存取的內容或過期附件，也無法重建所有互動元件。

## 隱私

圖表繪製、檔案產生及手動截圖裁切都在瀏覽器內完成，沒有 AI Conversation Exporter 轉檔伺服器、遙測或付款系統。擴充功能使用目前開啟的 ChatGPT 登入工作階段，向原服務取得可用的對話資料與媒體。預覽資料保存在瀏覽器的工作階段儲存空間；本機儲存空間用來保留偏好設定。權限與資料流程請見[架構說明](../architecture.md)及[簡體中文技術說明](README.zh-CN.md)。

## 版本紀錄

完整版本紀錄請見[變更紀錄](../../CHANGELOG.md)。1.7.0 將專案更名為 AI Conversation Exporter，並改善三個主要平台的視覺匯出。1.6.2 整理原始碼與測試目錄，並加入貢獻指南及 Chromium 自動檢查；安裝路徑不變。1.6.1 在擴充功能與 README 新增繁體中文。1.6.0 將英文設為預設介面，並在擴充功能中提供語言切換。1.5.1 改善獨立 SVG、Mermaid、原生圖表與快速 PDF 匯出，也新增三輪混合圖形壓力測試。

## 開發與測試

開發需使用 Node.js 22 以上；安裝擴充功能不需要。

```sh
npm ci
npm run check
npm test
```

瀏覽器測試使用獨立的 Playwright Chromium 設定與合成對話。完整 PDF 測試另需 Python、`pypdf`、`pypdfium2` 和 Pillow：

```sh
npx playwright install chromium
python -m pip install pypdf pypdfium2 pillow
npm run test:i18n
npm run test:visual-stress
node scripts/capture-readme.cjs
```

壓力測試以 8、80、198 則訊息分三輪檢查閱讀器、PDF 預覽下載和快速 PDF。其他測試指令請見 [package.json](../../package.json)。若修改繪製相關依賴，請執行 `npm run build:vendor` 重新產生本機套件和授權聲明。依賴套件及字型來源記錄於[依賴來源清單](../../extension/vendor/provenance.json)。

AI Conversation Exporter 是獨立專案，與支援的 AI 服務無隸屬關係，並採用 [MIT 授權](../../LICENSE)。
