---
name: stacked-card-scroll
description: '自訂 Layout 在視窗頂底邊緣把卡片壓縮成最多 3 層立體堆疊 (縮放步階 0.04f, 深度暗化), 點擊壓縮卡自動捲入展開, 並以彈簧補間增刪重排.'
---

# Stacked Card Scroll | 雙向卡片深度堆疊捲動

> 來源: `StackedCardScrollLayout.kt` (`BidirectionalStackedCardList`, `StackedCardListState`), `CapsuleComponents.kt` (深度暗化遮罩).

## 核心作用與適用場景

- **變化起點**: 捲動位置; 離開視窗頂/底的卡片被"釘"在邊緣, 依溢出距離轉成深度 `depth`.
- **操作落點**: 捲動手勢; 點擊壓縮卡 (`depth > 0.35f`)→ `scrollToExpandItem`.
- **誰跟著回應**: 邊緣卡片縮小, 淡出, 變暗; `slotState.depthState` 供卡片內容自行降級 (如停用按鈕).
- **周圍是否讓位**: 是. 增刪項目時其餘卡片用 `ItemReflowAnim` 彈簧補間滑向新位置.
- 適用: 清單, 待辦, 訊息卡片列; 需要"看得到上下還有內容"的深度提示.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 最大堆疊層數 | `MAX_STACK_DEPTH = 3f`; 實際 `activeMaxDepth = min(3, maxHeadroom / peekStep)`, `maxHeadroom = (availableInnerH − 78.dp) / 2` |
| 每層露出 | `peekStep = 8.dp` |
| 縮放步階 | `SCALE_STEP_PER_LAYER = 0.04f`: `scale = max(0.75f, 1 − 0.04 × depth)`; ReducedMotion 為半步階 `0.02f` 且最多 3 層 |
| 淡出 | `FADE_OUT_DEPTH = 4f`; `depth ≤ 3` alpha=1, 其後 `alpha = 1 − (depth − 3)`; `depth > 4.1` 不擺放; 超出 `activeMaxDepth` 的部分以 `peekStep × 0.5` 縮進 |
| 壓縮判定 | `COMPRESSED_STACK_INTERACTION_THRESHOLD = 0.35f` |
| 堆疊釘位 | `topPinY = topBound + peek × clamp(scroll / effectiveStride, 0, activeMaxDepth)`; `bottomPinBottomY = bottomBound − peek × clamp(remainingScroll / effectiveStride, ...)`; `effectiveStride = avgStride − peekStep` |
| 深度計算 | 頂: `(topPinY − rawTop) / (h + gap)`; 底: `(rawBottom − bottomPinBottomY) / (h + gap)`; 取較大者決定上/下堆 |
| 變換原點 | 頂堆 `(0.5, 0f)`, 底堆 `(0.5, 1f)`, 正常 `(0.5, 0.5)`; `zIndex = 10 − depth` |
| 深度暗化 | 疊加黑色遮罩 `alpha = clamp(depth × step, 0, max)`: 深色 `step 0.11 / max 0.42`, 淺色 `step 0.055 / max 0.22`; `depth` 夾 `0..4` |
| 展開捲動 | `scrollToExpandItem(index)`: 若卡片頂在上堆區 → 把它捲到 `topBound + peek × min(index, activeMax)`; 否則把底部捲到 `bottomBound − peek × min(剩餘數, activeMax)`; `animateScrollDelta` 預設 `spring(0.85f, 340f)`; `\|delta\| < 1f` 忽略 |
| 置中捲動 | `scrollToCenterItem`: `spring(0.88f, 320f)` |
| 重排補間 `ItemReflowAnim` | `spring(dampingRatio = 0.8f, stiffness = 380f)`, 初始偏移 `prevNaturalTop − naturalTop`; 僅 key 列表變化且非 ReducedMotion 時啟動 |
| 固定展開項 | `pinnedExpandedKey` (如編輯中): `scale=1, alpha=1, zIndex=20, depth=0`, 夾在可視範圍內 |
| 鍵盤/無障礙 | PageUp/PageDown 捲動 `viewport × 0.75`; 上下鍵捲動 `62.dp + gap`; `verticalScrollAxisRange` + `scrollBy` 語意 |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **直接使用 `Layout` 而非 `SubcomposeLayout`**: 子項目一次性組合, 捲動中不做子組合.
2. **所有堆疊計算放在 placement 區塊**: `scrollOffsetState`, `visualOverscrollState`, `animFrameNanos` (`MutableFloatState/LongState`)只在 `layout { }` 內讀取; 捲動與鍵盤升降 0 重組, 0 重測.
3. **預配置緩衝陣列** (`placedTopYsBuffer`, `scalesBuffer`, `depthsBuffer`...)+ 容量倍增, 零分配.
4. **`placeRelativeWithLayer { scaleX; scaleY; alpha; transformOrigin }`**: 縮放, 淡出走 GraphicsLayer.
5. **`StackedCardSlotState.depthState` 寫入帶 `0.004f` 去抖**; 卡片以 `stackDepthProvider: () -> Float` lambda 讀取, 暗化遮罩在 `graphicsLayer { alpha }` 內計算.
6. **逐幀動畫手動驅動**: `reflowSignal` (`DROP_OLDEST` Flow)喚醒 `withFrameNanos` 迴圈, 無動畫時迴圈自動結束.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
