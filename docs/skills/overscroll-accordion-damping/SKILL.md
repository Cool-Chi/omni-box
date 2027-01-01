---
name: overscroll-accordion-damping
description: '自訂捲動容器滑抵頂底邊界時以漸近斜率阻尼拉伸 (初始斜率 0.55f), 位移按 0.76f/0.24f 分配成整體平移與前 5 項手風琴間距拉伸, Fling 撞界動量由臨界阻尼彈簧吸收回彈.'
---

# Overscroll Accordion Damping | 列表邊界手風琴阻尼回彈

> 來源: `StackedCardScrollLayout.kt` (`computeVisualOverscrollPx`, `consumeScrollDelta`, `runOverscrollSpringToZero`, `overscrollFlingBehavior`).

## 核心作用與適用場景

- **變化起點**: 手指或 Fling 在頂/底邊界仍有剩餘位移.
- **操作落點**: 捲動容器; 手指拖曳時 1:1 累積"原始過界量", 顯示量經阻尼壓縮.
- **誰跟著回應**: 整份列表整體位移, 越靠近邊界的前 5 項額外被拉開間距 (手風琴感).
- **周圍是否讓位**: 是, 靠近邊界的項目位移較大, 遠端較小, 產生間距伸展.
- 適用: 不想用系統 `OverscrollEffect` (Android 12 的拉伸)而需要自訂, 可與堆疊/重排共存的邊界回饋.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 最大視覺過界 | `maxOverscrollPx = 72.dp` |
| 原始→視覺阻尼 | `scaled = 0.55 × \|raw\|`; `visual = max × scaled / (max + scaled)` (雙曲漸近線, 永不超過 max) |
| 初始斜率 | `OVERSCROLL_INITIAL_SLOPE = 0.55f` (`raw` 很小時 `visual ≈ 0.55 × raw`) |
| 原始量上限 | `maxRaw = maxVisual × 14f` |
| 反函數 | `raw = max × v / (0.55 × (max − v))`, `v` 夾在 `max × 0.96`, 分母 ≥ 0.001 |
| 即時導數 | `slope = 0.55 × (max / (max + 0.55 × \|raw\|))²`, 用於把 Fling 速度換算成視覺速度 |
| 回推收回 | 手勢反向時先消耗過界量: `rawUnwind = min(\|delta\|, \|visual\| / 0.55)`, 視覺量以 0.55 斜率減少; `< 0.05` 視為 0 |
| 累積條件 | 邊界剩餘位移 `> 0.001`, 且 `!reducedMotion && !isFlinging && !isProgrammaticScroll`; `nextRaw = (raw − leftover).coerceIn(±maxRaw)` |
| 位移分配 | 單項位移 `= visual × (0.76f + 0.24f × easeOut(t))`, `BASE_TRANSLATION_RATIO = 0.76f`, `ACCORDION_STRETCH_RATIO = 0.24f` |
| 手風琴範圍 | `OVERSCROLL_ACCORDION_SPAN_ITEMS = 5f`; `t = (距邊界項數 / 5).coerceIn(0,1)`; `easeOut(t) = 1 − (1 − t)²`; 頂部用 `index`, 底部用 `count − 1 − index` |
| 放手回彈 | `spring(dampingRatio = 1.0f, stiffness = 420f, visibilityThreshold = 0.25f)` (臨界阻尼, 無二次過衝) |
| Fling 撞界 | 衝擊係數 `OVERSCROLL_FLING_IMPACT_FACTOR = 0.55f`: `impactVel = −remainingVelocity × 0.55`, 夾在 `±(max × 22f)`; 觸發條件 `remainingVelocity` 超過 `±80f` 且位於對應邊界 |
| 已在過界時 Fling | 背向列表: `visualVel = (−v × slope).coerceIn(±1400f)` → 彈簧回零; 朝向列表: 先走一般 Fling, 結束若仍有過界再回彈 |
| 撞界起始 | 從 0 起算的彈簧, 每幀以 `computeVisualOverscrollPx(value / 0.55, max)` 轉換, 避免瞬間跳出阻尼曲線 |
| 停用 | `ReducedMotion` 或存在 `pinnedExpandedKey` 時 visual = 0 |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **兩個 `MutableFloatState` (raw / visual)只在 Layout placement 讀取**: 過界期間不重組, 不重測.
2. **位移在 `placeRelativeWithLayer` 的 y 上直接相加**: 與堆疊座標同一次計算.
3. **`ScrollableState { delta -> consumeScrollDelta(delta) }`**: 不依賴 Compose 預設 overscroll, 邏輯集中在 state 類.
4. **自訂 `FlingBehavior`**: 在 fling 結束時才攔截殘餘速度, 不額外建立偵測器.
5. **`isScrollInProgress` 的 `snapshotFlow`**: 手指離開且仍有過界時自動 `settleOverscrollIfIdle`.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
