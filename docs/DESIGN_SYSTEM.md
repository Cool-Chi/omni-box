<!-- tpl: DESIGN_SYSTEM v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 設計系統 (`DESIGN_SYSTEM.md`)

> 色碼與物理常數以程式碼為準, 本檔僅存實碼指標 (`路徑#符號`); UI 原語紅線之家為 §3.

## 1. 語意 Token

M0 保留原生控制項和量測文字. M1 採溫潤卡片風, 以松綠主動作, 暖白底與相片紙盒插圖引導選檔. 字型依平台使用系統字型, 色彩與尺寸以實碼為準.

| 語意角色 | 程式碼路徑#符號 |
| :--- | :--- |
| 明暗主題 | `src/ui/app.css` 根元素色彩, `src/ui/controls.tsx#useAppearance` |
| 卡片結構 | `src/ui/app.css` 的 .card, .columns 與 .single |
| 結果次要主動作 | `src/ui/Results.tsx#Results` |
| 按壓, 拖放, 彈窗, 進度與分段選擇 | `src/ui/app.css` 的 prefers-reduced-motion 與各元件樣式 |
| 雙語介面 | `src/ui/locale.ts#copy` |

## 2. 字體與動效紀律

- UI 使用系統或自託管字型, 不因開啟介面下載轉檔用的 Noto Sans TC (ADR-006)
- 實測頁不加裝飾動效. M1 的外部 UI 設計 Skill 僅能修改外場元件外觀, 不得改核心邏輯, 狀態機或事件順序 (ADR-009)

## 3. UI 原語與靜態守門

- 手機以大按鈕或清單操作, 桌面左右雙欄共用元件. 主動作為分享或下載, 「換一種」為醒目的次要主按鈕 (ADR-009)
- M1 外觀調整逐檔核對差異, 排除核心, 行為與狀態定義. 以下為元件建立後的外部資源初篩, 命中時逐項確認 (ADR-009)

```powershell
$ui = Get-ChildItem -Path src/ui -Recurse -File -Include *.tsx,*.css
Select-String -Path $ui.FullName -Pattern 'https?://'
```

## 4. 多語系與術語對照

- 明暗預設跟隨系統, 設定可手動切換. 成品後綴依系統語言選用, 詳見藍圖 §6 (ADR-009)

| 英文術語 | 台灣繁體中文標準術語 |
| :--- | :--- |
| Shrink | 縮小檔案 |
| No gain | 沒變小 |
| Merge | 合併 |
| Split | 拆成單頁 |
| Cancelled | 已取消 |
