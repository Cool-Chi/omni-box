<!-- tpl: COMPONENTS v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 元件清冊 (`COMPONENTS.md`)

> 所有需求與規格提及 UI 元件一律使用本表「正式名稱」. 目前路徑欄為行為規格來源. M1 起逐項改指 `src/ui/` 實作, 外觀權限依 ADR-009.

## 1. 選檔與動作

| 正式名稱 | 程式碼路徑 | 一句話行為契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- | :--- |
| 環境檢查首頁 | `src/app/main.tsx` | 透過 ?m0=1 顯示版本, 隔離狀態與 SW 接管狀態 | ADR-009 |
| M0 實機風險驗證 | `src/m0/lab.tsx` | 六項獨立測試與去識別報告 | ADR-005, ADR-006, ADR-009 |
| 工具包引導 | `docs/INITIAL_PLAN.md` | 圖片進階, 影音, PDF 與文件, 解壓縮預設全選, 可略過或背景下載 | ADR-006 |
| 首頁 | `src/ui/App.tsx` | 手機選檔或接收分享, 桌面左欄可拖放, 右欄列最近成品或可用動作 | ADR-005 |
| 動作選單 | `src/ui/Workspace.tsx` | 依藍圖 §8 排列格式, 點選即執行, 必要時先確認下載, 損失或大檔 | ADR-002 |
| 批次清單 | `src/ui/Workspace.tsx` | 同類共用按鈕, 混合逐檔選後全部開始, 只在可合併圖片或 PDF 顯示排序箭頭 | ADR-002 |
| PDF 合併 | `docs/INITIAL_PLAN.md` | 單檔自動補選後進排序清單, 不提供 PDF 縮小 | ADR-002 |
| PDF 拆頁 | `docs/INITIAL_PLAN.md` | 方案 B 用方格多選頁碼, 可併成新檔或逐頁輸出 | ADR-004 |

## 2. 執行與結果

| 正式名稱 | 程式碼路徑 | 一句話行為契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- | :--- |
| 進度頁 | `src/ui/Workspace.tsx` | Android 返回平時回上一頁, 執行中先確認取消, 保留已完成項目後進結果頁 | ADR-004 |
| 總結帳單 | `src/ui/Results.tsx` | 同列完成, 沒變小, 失敗與已取消, 優先一次分享全部成功項目 | ADR-004 |
| 成品卡 | `src/ui/Results.tsx` | 可單獨分享或下載, 選換一種重新規劃 | ADR-004 |
| 失敗卡 | `src/ui/Results.tsx` | 可複製去識別診斷, 不顯示於其他分享內容 | ADR-003 |
| 設定頁 | `src/ui/controls.tsx` | 切換語言, 縮小設定檔與明暗主題, 開啟 M0 | ADR-009 |

## 3. UI 原語

基礎 UI 原語清單與硬性紅線統一維護於 `docs/DESIGN_SYSTEM.md` §3, 本檔不重複列舉.
