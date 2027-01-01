<!-- tpl: README v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box

[繁體中文](#繁體中文) · [English](#english)

## 繁體中文

### 簡介

omni-box 規劃讓你在手機或電腦選取檔案, 點選目標格式後直接在瀏覽器轉換. 首次下載所需工具包後即可離線使用, 原檔不會上傳. 目前提供 [M0 實機驗證頁](https://cool-chi.github.io/omni-box/), 首次部署待推送 main. 測試結果可複製為 Markdown, 尚未提供正式轉檔功能.

### 核心功能

以下為規劃範圍.

- **辨識檔案** 依內容列出可用動作, 遇到可能損失的資料先提醒.
- **圖片與影音** 轉換格式或縮小, 沒變小就不另存.
- **文件處理** 合併 PDF, 選頁拆分, 依工作表匯出 CSV.
- **批次處理** 中途取消仍保留完成項目, 結果可逐件或一起分享.
- **本機保存** 首頁列出最近成品, 可下載或清除. ZIP 原樣封存, 照片位置資訊也會保留.

### 系統與裝置相容性

預定驗收 Windows 11 的 Chrome 與 Edge, 以及 Android 手機和平板的 Chrome. iOS 和 Firefox 依可用能力降級, 尚未進行實測.

### 快速開始與開發指令

先讀[專案狀態](PROJECT_STATE.md)與[M0 規格書](docs/M0_SPEC.md). 在專案根目錄以 Windows PowerShell 執行文件檢查, 假設 assets 與 omni-box 位於同一層.

```powershell
powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File ..\assets\lint\docs-lint.ps1 -Root . -Profile software-dev -Platform Web -Strict
```

使用 Node.js 26 與系統 tar. 先執行 `npm ci` 和 `npm run assets:fetch`, 再以 `npm run dev` 開啟開發環境. `npm run verify` 依序執行型別, 守門, 測試與正式建置. 接著用 `npm run preview` 在 localhost 驗證 SW. `VITE_BASE_PATH` 預設為 `/omni-box/`, 根路徑部署請指定 `/`.

### 架構與文件索引

| 想了解的內容 | 入口 |
| :--- | :--- |
| 規劃來源與補充決議 | [初始藍圖](docs/INITIAL_PLAN.md) · [決策索引](docs/DECISIONS.md) |
| 分層與介面 | [架構](docs/ARCHITECTURE.md) · [資料契約](docs/DATA_CONTRACTS.md) |
| 操作與外觀 | [元件清冊](docs/COMPONENTS.md) · [設計系統](docs/DESIGN_SYSTEM.md) |
| 維護與發版 | [作業劇本](docs/PLAYBOOKS.md) · [技能索引](docs/skills/README.md) · [更新日誌](CHANGELOG.md) |

### 不在範圍內的功能 (Out of Scope)

不提供伺服器代轉或 PDF 縮小. Word 轉 PDF, 字型檔轉換, EPUB 與進階參數面板延至後續版本.

## English

### Overview

omni-box is a planned offline file converter for phones and desktops. The [M0 lab](https://cool-chi.github.io/omni-box/) covers six device tests with a Markdown report. Production conversion is pending.

### Core Features

The browser will identify files, offer compatible actions and process them locally. Downloaded tools will work offline. Cancelling a batch keeps completed outputs. ZIP archives preserve the original metadata.

### Platform & Device Compatibility

Acceptance testing will target Chrome and Edge on Windows 11 and Chrome on Android phones and tablets. Other browsers will use capability detection.

### Quick Start & Development Commands

Run the PowerShell command above to check the documentation. With Node 26 and tar, run `npm ci`, `npm run assets:fetch`, `npm run verify` and `npm run preview` to test the production shell locally. The default base path is `/omni-box/`.

### Architecture & Documentation Index

Start with the [roadmap](PROJECT_STATE.md), [architecture](docs/ARCHITECTURE.md), [contracts](docs/DATA_CONTRACTS.md) and [decisions](docs/DECISIONS.md).

### Out of Scope

Server-side conversion and PDF compression are excluded. Office-to-PDF conversion is deferred.
