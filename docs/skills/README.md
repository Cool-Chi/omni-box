<!-- tpl: SKILLS v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 專案技能庫索引 (`docs/skills/README.md`)

> 本目錄收錄自製技能. 依元件與任務選讀對應的 `SKILL.md`, 需要實作細節時再開啟其參考文件. 外部技能依 `AGENTS.md` §5.3 留在使用者層級.

## M1 使用方式

以 [設計系統](../DESIGN_SYSTEM.md) 的溫潤卡片風為基準. `frontend-design` 用於外場的版面, 色彩, 字級和按鈕層級提案. `web-design-guidelines` 用於檢查鍵盤焦點, 觸控操作, 長檔名, 對比, 狀態提示和響應式版面. 兩者都在 M1 使用. Phase 0 與 M0 依 [ADR-009](../decisions/ADR-009.md) 保留實測所需介面.

自製技能取自 TotalCheck 的 Jetpack Compose 動效文件. Kotlin 範例與物理參數供參考, 轉用到 Web 時以現有 React, CSS 和瀏覽器原語實作. 動效只呈現已發生的狀態, 尊重 `prefers-reduced-motion`, 鍵盤和觸控使用者都有明確的操作入口. 轉檔, 取消和提交時機依 [元件清冊](../COMPONENTS.md) 與 [ADR-009](../decisions/ADR-009.md). 下表是 M1 提案與驗收時的選讀建議.

| 元件與操作 | 建議使用 |
| :--- | :--- |
| 環境檢查首頁, M0 實機風險驗證 | 原生控制項與量測文字即可. |
| 工具包引導 | 外部兩項技能用於四類工具包的勾選, 略過與下載狀態. 若已支援批次切換, 可用 [錯峰批次切換](staggered-bulk-selection/SKILL.md) 的短回饋, 勾選狀態與摘要立即反映. |
| 首頁 | `frontend-design` 定義手機選檔大按鈕與桌面雙欄. [按壓回饋](slide-out-cancel-tactile/SKILL.md) 可用於既有選檔按鈕的外觀. 桌面拖入檔案可參考 [磁吸效果](magnetic-attraction/SKILL.md) 的落點高亮, 檔案接受條件沿用原規格. |
| 動作選單 | `frontend-design` 定義常用格式與更多格式的按鈕層級. 下載, 損失或大檔的既有確認可參考 [局部彈窗](scoped-modal-transition/SKILL.md) 的短進退場, 以 `web-design-guidelines` 檢查焦點與關閉操作. |
| 批次清單, PDF 合併 | [拖曳排序](drag-to-reorder/SKILL.md) 先用於上下箭頭移動後的卡片讓位提示. 依原規格只在可合併圖片或 PDF 的情境顯示上下箭頭. 拖曳手把屬額外互動提案. |
| PDF 拆頁 | `web-design-guidelines` 檢查頁碼格的點擊範圍, 焦點及選取狀態. [液態分段指示器](liquid-tab-indicator/SKILL.md) 可用於"併成一份"與"各自存成單頁"的選項切換. |
| 進度頁 | [進度條過衝回彈](spring-stepper-progress/SKILL.md) 取短幅平滑與完成回饋. 顯示值依實際進度, 完成由實際狀態決定. 執行中返回的既有取消確認可用 [局部彈窗](scoped-modal-transition/SKILL.md) 的外觀過渡. |
| 總結帳單 | `frontend-design` 整理完成, 沒變小, 失敗, 已取消的資訊層級, 並突出分享全部成功項目. `web-design-guidelines` 檢查狀態文字與色彩辨識. |
| 成品卡 | `frontend-design` 突出分享或下載, 其次是"換一種". [按壓回饋](slide-out-cancel-tactile/SKILL.md) 提供主按鈕的觸控回饋. 用 `web-design-guidelines` 核對長檔名與操作名稱. |
| 失敗卡 | `web-design-guidelines` 優先檢查失敗原因, 複製診斷的可操作性及複製成功提示. |
| 設定頁 | [液態分段指示器](liquid-tab-indicator/SKILL.md) 可用於縮小設定檔或明暗主題選擇. 手動切換主題時, [圓形擴散切換](radial-theme-transition/SKILL.md) 可列為後續視覺提案, 優先交付可立即切換的版本. |

## 自製技能索引

| 名稱 | 觸發任務 | 路徑 |
| :--- | :--- | :--- |
| 按壓滑出取消 | 優先考慮現有按鈕的輕微按壓外觀. 遵循原有點擊和取消行為. | [`slide-out-cancel-tactile/SKILL.md`](slide-out-cancel-tactile/SKILL.md) |
| 局部模態彈窗 | 優先考慮既有確認視窗的淡入與輕移. 焦點進出, 關閉與返回依元件契約. | [`scoped-modal-transition/SKILL.md`](scoped-modal-transition/SKILL.md) |
| 拖曳排序 | 優先考慮批次清單或 PDF 合併項目的移位提示. 鍵盤與觸控可使用既有排序箭頭. | [`drag-to-reorder/SKILL.md`](drag-to-reorder/SKILL.md) |
| 進度條過衝回彈 | 優先考慮進度列平滑更新與完成提示. 顯示不得提前到達完成. | [`spring-stepper-progress/SKILL.md`](spring-stepper-progress/SKILL.md) |
| 液態分段指示器 | 設定頁與 PDF 拆頁的少量具名選項. 可先使用簡單滑動底色. | [`liquid-tab-indicator/SKILL.md`](liquid-tab-indicator/SKILL.md) |
| 錯峰批次切換 | 已有一次切換多個選項時可選用. 長清單與減少動效模式可直接更新. | [`staggered-bulk-selection/SKILL.md`](staggered-bulk-selection/SKILL.md) |
| 磁吸效果 | 可選用於桌面拖放區或已核准的排序手把. 取可放置位置的回饋. | [`magnetic-attraction/SKILL.md`](magnetic-attraction/SKILL.md) |
| 圓形擴散切換 | 僅在要加強手動主題切換的視覺辨識時評估. | [`radial-theme-transition/SKILL.md`](radial-theme-transition/SKILL.md) |
| 鍵盤定錨彈窗 | 若日後有須呼叫軟鍵盤的輸入彈窗, 可參考保持欄位可見的做法. | [`ime-anchored-scoped-modal/SKILL.md`](ime-anchored-scoped-modal/SKILL.md) |
| 微光骨架 | 若有首次載入且能預估尺寸的區塊再評估. 轉檔與工具包下載已有明確的狀態提示. | [`startup-skeleton-shimmer/SKILL.md`](startup-skeleton-shimmer/SKILL.md) |
| 標籤擠開預熱 | 若日後確認採水平標籤列再評估. 現有格式選單以可辨識的大按鈕或清單為主. | [`expanding-tag-selection/SKILL.md`](expanding-tag-selection/SKILL.md) |
| 液態圖示與圓點分頁 | 若日後有輪播再評估. 工具包與設定選項宜保留文字. | [`liquid-icon-dot-pager-indicator/SKILL.md`](liquid-icon-dot-pager-indicator/SKILL.md) |
| 中心聚焦縮放 | 適合預覽輪播. 現有批次清單與結果頁重視同時比對多筆資訊, 建議保留等寬清單. | [`center-focus-scaling/SKILL.md`](center-focus-scaling/SKILL.md) |
| 雙向卡片堆疊 | 適合瀏覽型卡片. 批次清單與結果頁應讓檔名, 狀態和操作直接可見. | [`stacked-card-scroll/SKILL.md`](stacked-card-scroll/SKILL.md) |
| 手風琴阻尼 | 裝飾性捲動回饋. 批次清單與結果頁建議沿用原生捲動. | [`overscroll-accordion-damping/SKILL.md`](overscroll-accordion-damping/SKILL.md) |
| 鄰近波紋 | 裝飾性連動. 特別是密集的 PDF 頁碼格, 建議只標示實際選取的項目. | [`neighbor-ripple-wave/SKILL.md`](neighbor-ripple-wave/SKILL.md) |
| 長按刪除環 | 若新增危險操作時才評估. 現有取消轉檔走明確的確認流程. | [`hold-to-delete-perimeter-ring/SKILL.md`](hold-to-delete-perimeter-ring/SKILL.md) |
| 長按展開卡片 | 若日後有經確認的卡片展開手勢再評估. 目前"換一種"與設定入口宜保持明顯可點. | [`progressive-hold-card-expansion/SKILL.md`](progressive-hold-card-expansion/SKILL.md) |
