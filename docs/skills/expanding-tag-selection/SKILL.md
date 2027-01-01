---
name: expanding-tag-selection
description: '水平標籤列中, 選取標籤放大至 1.08f 並以自訂 Layout 平滑推開鄰居, 順序變動由彈簧補償, 遠距點擊走 320ms 預熱過渡, 尾端以 DstIn 漸層淡出.'
---

# Expanding Tag Selection | 標籤擠開與遠距預熱滑動

> 來源: `ExpandingChecklistTabBar.kt`.

## 核心作用與適用場景

- **變化起點**: 被選取 (或被 Pager 滑動接近中)的標籤; 展開量由連續的 `selectionFraction ∈ [0,1]` 決定.
- **操作落點**: 標籤本體 (點擊, 方向鍵, 長按拖曳); 右側可橫向捲動.
- **誰跟著回應**: 選取標籤放大, 內距變寬, 計數文字淡入; 前後鄰居被推開; 選取項自動捲入視野.
- **周圍是否讓位**: 是. 自訂 `Layout` 在量測階段把放大後寬度與額外邊距計入 `xCursor`, 鄰居以 1:1 位移讓位.
- 適用: Pager 頁籤, 清單分頁, 可排序標籤列, 任何"選取即擴張"的膠囊群.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 |
| :--- | :--- |
| 選取縮放 | `ACTIVE_TAG_SCALE = 1.08f`; `scale = lerp(1f, 1.08f, t)` |
| 拖曳升起縮放 | `FLOATING_TAG_LIFT_SCALE = 1.06f` (彈簧 `0.8f / 420f`) |
| 選取分數 `t` | Pager 模式: `(1 - abs(currentPage + offsetFraction - index)).coerceIn(0,1)`; 遠距模式: 目標 `p`, 來源 `1 - p`, 其餘 0; 順序凍結時選取=1, 其餘=0 |
| 遠距過渡 | `DistantTabTransition(fromPage, toPage, progress: Animatable(0f))`; **320ms** 由呼叫端以 `progress.animateTo(1f, tween(320))` 驅動 (時長常數位於 TabBar 之外的呼叫端, 規格依任務定義) |
| 額外鄰居邊距 | `extraNeighborMarginPx = 4.dp * t` (左右各一份); 標籤間距 `baseGap = 8.dp`; 首尾 padding `4.dp`; 列首尾 Spacer `12.dp` |
| 內距 | 水平 `lerp(14.dp, 18.dp, t)`; 垂直 `9.dp`; 最小高度 `40.dp`; 標題最大寬 `168.dp` |
| 計數文字淡入 | `revealAlpha = ((t - 0.16f) / 0.72f).coerceIn(0,1)`; `revealScale = lerp(0.84f, 1f, t)`; `t > 0.05f` 才擺放; 原點 `(0f, 0.5f)`; 寬度 `(6.dp + countWidth) * t` |
| 重排補償彈簧 `TabReflowAnim` | `spring(dampingRatio = 0.78f, stiffness = 460f)`, 初始偏移 `= currentOffset + (prevNaturalLeft - naturalLeft)`, 夾在 `±420f` |
| 補償觸發條件 | 僅 **列表順序/數量改變** (`orderChanged && hadPreviousOrder`); 單純 Pager 滑動造成的寬度伸縮 1:1 跟隨, 避免雙重動效; 被拖曳項與 `suppressedReflowId` 不補償 |
| 選取項捲入視野 | 邊距 `28.dp`, 額外預估展開寬 `52.dp`; `animateScrollTo(spring(0.88f, 360f))`; `ReducedMotion` → `scrollTo` |
| 尾端淡化遮罩 | 寬 `32.dp` (`coerceAtMost(width)`), `Brush.horizontalGradient(Black → Transparent)`, `BlendMode.DstIn`; 僅 `scrollState.value < maxValue` 時繪製 |
| 層級 | `zIndex = 1f + t` (選取項壓在鄰居上方), 拖曳槽位 `0f` |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **`selectionFractionProvider: () -> Float`**: 以 lambda 傳入, 只在 `drawBehind` / `Layout` 的 measure / `BasicText(color = {...})` 內讀取, Pager 滑動時 composition 不重跑.
2. **自訂 `Layout` 量測階段決定位置**: `measurable.measure(Constraints())` 取得自然寬, 按 `scale` 與 `extraMargin` 累加 `xCursor`; 位置以 `placeRelativeWithLayer { scaleX/scaleY }` 套用, 縮放走 GraphicsLayer 不觸發重新量測.
3. **重排彈簧手動逐幀驅動**: `TargetBasedAnimation` + `withFrameNanos` 寫入 `reflowFrameNanos` (`mutableLongStateOf`), 該值**只在 Placement 區塊讀取**, 因此只有 placement 失效, 無文字重組.
4. **緩衝陣列重用**: `placeablesBuffer / fractionsBuffer / visualLefts ...` 預先配置並 `ensureCapacity` 倍增, 量測路徑零物件分配.
5. **離螢幕合成僅用在遮罩**: 外層 `graphicsLayer { compositingStrategy = Offscreen }` 讓 `DstIn` 只作用於這一列.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
