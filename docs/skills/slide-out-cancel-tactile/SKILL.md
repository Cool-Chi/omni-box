---
name: slide-out-cancel-tactile
description: '按鈕按壓時縮至 0.94f 並下沉 1.5dp, 70ms 後鎖定手勢; 手指滑出 44dp 安全半徑時按壓強度依曲線衰減回彈, 放開即取消點擊.'
---

# Slide-Out Cancel Tactile | 按鈕按壓下沉與滑出取消

> 來源: `SlideOutCancelModifier.kt` (`slideOutCancelClickable`, `computeSlideOutPressStrength`).

## 核心作用與適用場景

- **變化起點**: 手指按下的元件本身.
- **操作落點**: 元件邊界內放開才觸發 `onClick`; 滑出邊界後放開 = 取消.
- **誰跟著回應**: 按下元件縮放 + 下移 + 疊加暗化遮罩; 父層捲動/翻頁手勢在 70ms 後被本元件鎖定.
- **周圍是否讓位**: 不讓位.
- 適用: 所有按鈕, Chip, Icon Button, Tab; 尤其是放在 Pager/捲動容器內需要"按住不被搶手勢"的元件.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 單一狀態 | `pressStrength: Animatable<Float>`, 0 = 靜止, 1 = 完整按下 |
| 縮放 | `PRESS_SINK_SCALE = 0.94f`: `scale = lerp(1f, 0.94f, p)`, 原點 `(0.5, 0.5)` |
| 下沉 | `PRESS_SINK_TRANSLATION_Y = 1.5.dp`: `translationY = lerp(0, 1.5dp, p)` |
| 暗化遮罩 | `Color.Black.copy(alpha = maxAlpha × p)`; 預設深色 `0.24f`, 淺色 `0.14f` (以 `surface.luminance() < 0.5f` 判斷), 可由 `maxDeepenAlpha` 覆寫 |
| 按下彈簧 | `spring(dampingRatio = 0.85f, stiffness = 920f, visibilityThreshold = 0.002f)` → 目標 1f |
| 回彈 (放開/取消) | `spring(0.82f, 620f, 0.002f)` → 目標 0f |
| 滑回內部恢復 | `spring(0.85f, 880f, 0.002f)` → 目標 1f (僅當 `targetValue < 0.999f`) |
| 手勢鎖定 | `HOLD_LOCK_DELAY_MS = 70L`: 按住滿 70ms 即 `isGestureLocked = true`, 並 `consume()` Main pass 事件 (阻止父層捲動搶手勢); 若 70ms 內水平位移 `> touchSlop` 先成立 → `exceededHorizontalSlopEarly`, 不鎖定 (讓父層正常橫向滑動) |
| 安全半徑 | `SLIDE_OUT_CANCEL_DISTANCE = 44.dp` |
| 衰減曲線 | `dx = 超出左右邊界的距離`, `dy = 超出上下邊界的距離`, `dist = hypot(dx, dy)`; `strength = (1 − dist / 44dp).coerceIn(0,1) ^ 1.35`; 在邊界內恆為 1; 半徑 ≤ 0.5px 回 0 |
| 滑出期間 | 不用彈簧, `snapTo(strength)` 1:1 跟隨手指, 距離 ≥ 44dp 時完全回彈到靜止 |
| 觸發規則 | 放開時 `isInsideBounds && !longPressFired` → `onClick`; 滑出邊界 → `onPressCancelled` |
| 長按 | `delay(viewConfig.longPressTimeoutMillis)` 後若仍在界內且未取消 → 先 `animateToRest()` 再 `onLongClick` |
| ReducedMotion | 不縮放不位移; `snapTo(if (inside) 1f else 0f)`, 僅保留暗化回饋 |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **`graphicsLayer { }` 區塊讀 `pressStrength.value`**: 縮放與位移走 GraphicsLayer, 按壓動畫期間 0 重組, 0 重測.
2. **暗化遮罩在 `drawWithContent` 內繪製**: 與縮放共用同一 `Animatable`, 不建立額外 state.
3. **回呼一律 `rememberUpdatedState`**: `pointerInput` 不因 lambda 變動而重啟, 避免手勢中斷.
4. **事件雙通道**: `PointerEventPass.Main` 判斷是否被別人消費並決定鎖定, `Final` 讀最終座標與放開.
5. **協程只負責動畫**: `animJob` / `longPressJob` 在 `DisposableEffect.onDispose` 取消.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
