---
name: liquid-tab-indicator
description: '雙模態/多段分段切換時, 以前後緣非對稱彈簧驅動的液態膠囊指示器, 搭配雙層文字像素級反色裁切與觸控壓暗回饋.'
---

# Liquid Tab Indicator | 液態分段指示器

> 來源: `LiquidTabBar.kt` (指示器本體), `SlideOutCancelModifier.kt` (觸控回饋, `sinkScale=1f`, `maxDeepenAlpha=0.08f`).

## 核心作用與適用場景

- **變化起點**: 被點選的分段 (Tab); 指示膠囊從舊分段的左右邊界"拉伸 → 收攏"到新分段邊界.
- **操作落點**: 容器內任一分段, 點擊即切換; 快速連點時從當前飛行位置接續, 不重置.
- **誰跟著回應**: 選取文字 (以第二層文字疊圖裁切成膠囊形狀, 白字只出現在膠囊內), 未選取文字維持底層色.
- **周圍是否讓位**: 不讓位. 分段寬度固定 (等寬 `weight(1f)` 或變寬), 僅指示器移動.
- 適用: 空白清單/快速匯入這類 2~4 段模式切換, 設定頁分段控制, 可橫向捲動的變寬標籤列.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 |
| :--- | :--- |
| 狀態 | `leadingEdge: Animatable<Float>`, `trailingEdge: Animatable<Float>` (單位 px, 相對軌道) |
| 快彈簧 `fastSpring` | `dampingRatio = 0.82f`, `stiffness = 550f`, `visibilityThreshold = 0.5f` |
| 慢彈簧 `slowSpring` | `dampingRatio = 0.88f`, `stiffness = 380f`, `visibilityThreshold = 0.5f` |
| 方向判定 | `movingRight = targetCenter >= currentCenter`, 中心 = `(leading + trailing) / 2` |
| 右移 | 前緣 (leading=left)用 slow, 後緣 (trailing=right)用 fast → 右緣先衝, 左緣拖尾, 膠囊先被拉長 |
| 左移 | 前緣用 fast, 後緣用 slow (對稱反向) |
| 直接 snap 條件 | 首次初始化, `ReducedMotion`, `safeSelectedIndex == lastSelectedIndex` (僅尺寸變動) |
| 膠囊幾何 | `left = min(lead, trail)`, `right = max(lead, trail)` (夾在 `0..trackWidth`), 圓角半徑 `= height / 2`; 寬度 ≤ 0.5px 不繪製 |
| 容器 | 外框 `RoundedCornerShape(50)`, `containerPadding = 4.dp`, `itemSpacing = 4.dp`, `itemContentPadding = 12.dp × 8.dp` |
| 色彩 | 底層文字 `unselectedContentColor`, 疊層文字 `selectedContentColor` (不做色彩插值, 靠裁切達成像素級過渡) |
| 觸控回饋 | 每段用 `slideOutCancelClickable(sinkScale = 1f, sinkTranslationY = 0.dp, maxDeepenAlpha = 0.08f)`: 僅暗化 8%, 不縮放 |
| 語意 | `useTabSemantics` → `Role.Tab` + `selected` + `selectableGroup()`; 否則 `Role.Button`. 疊層 `clearAndSetSemantics {}` 避免重複朗讀 |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **兩個 `Animatable` 只在 Draw 階段讀值**: `drawBehind { leadingEdge.value ... }` 與 `drawWithContent { ... }` 內讀取, 動畫每幀只觸發重繪, 不觸發 recomposition.
2. **雙層文字疊圖**: 同一份 `LiquidTabContentRow` 畫兩次, 上層 `interactive = false`, 用 `clipPath(indicatorPath) { drawContent() }` 裁出膠囊區域; `Path` 以 `remember` 持有並 `reset()` 重用, 零分配.
3. **邊界量測不走重組**: `onGloballyPositioned` 只在邊界真正改變時才寫入 `mutableStateMapOf`, 只有 `LaunchedEffect` 的 key 會因此重啟.
4. **彈簧可被中斷**: 新目標直接 `animateTo` 覆蓋, 速度由 `Animatable` 保留, 自然接續.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
