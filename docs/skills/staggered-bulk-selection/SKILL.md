---
name: staggered-bulk-selection
description: '批次重置時底層資料立即更新, 視覺層由上而下以 20ms + idx×35ms (上限 560ms)錯峰取消勾選, 並附 1.045f 彈性脈衝放大的波浪效果.'
---

# Staggered Bulk Selection | 錯峰波浪批次狀態切換

> 來源: `CapsuleComponents.kt` (`CapsuleCheckItemRow` 的 `resetWaveKey` / `resetDelayMs` / `resetTriggeredAtMillis`).
> 延遲公式 `20 + idx × 35` (上限 560)由**呼叫端**計算並以 `resetDelayMs` 傳入, 不在讀取範圍檔案中, 下方列為規格值.

## 核心作用與適用場景

- **變化起點**: "全部重置"按鈕.
- **操作落點**: 整份列表; 資料層一次性寫入, 不等動畫.
- **誰跟著回應**: 每一列依自身索引延遲後才播放"取消勾選"視覺 + 脈衝.
- **周圍是否讓位**: 不讓位.
- 適用: 全選/全不選, 批次重置, 批次刪除前的狀態回退.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 資料層 | `item.isChecked` 立即變 false (資料與持久化不延遲) |
| 視覺層 | 每列自有 `visualChecked`; 波次期間保持 `true`, 延遲後才設為 `false` |
| 延遲 (規格) | `resetDelayMs = min(20 + idx × 35, 560)`, 由上而下 |
| 時序對齊 | `resetTriggeredAtMillis` (觸發時刻 `uptimeMillis`); `elapsed = now − triggeredAt`; `remainingDelay = (delay − elapsed).coerceAtLeast(0)`, 避免列表重組/捲動後延遲被重新計算 |
| 波次有效窗 | `elapsed < delay + 450L` 才參與; 滾進視窗較晚的列不會補播 |
| 去重 | `lastConsumedWaveKey` 與 `resetWaveKey` 比對, 同一波只消耗一次 |
| 初始預判 | 重組時 `isInActiveWave` → `visualChecked` 初值 `true`, 避免閃現未勾選 |
| 脈衝 | `wavePulseScale: Animatable(1f)`: 先 `animateTo(1.045f, spring(0.7f, 900f))`, 再 `animateTo(1f, spring(0.45f, 360f))` (過衝後欠阻尼回彈) |
| 脈衝外溢 | 卡片整體 `scale = pulse`; 左側色條 `scaleY = 1 + (pulse−1)×2.2`, `scaleX = 1 + 0.5×extra`; 狀態徽章 `scale = 1 + (pulse−1)×1.8` |
| 勾選轉場 | `checkedProgress: Animatable`, `spring(0.8f, 380f)` 驅動: 卡片背景/邊框/色條/徽章色 `lerp`; 整列 `alpha = lerp(1f, 0.45f, progress)` |
| 中斷 | 波次等待中若資料又變為已勾選 → `isWaveWaitingOrAnimating = false`, 立即以資料為準 |
| ReducedMotion | 無波次, 無脈衝, `checkedProgress.snapTo` |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **單一 `checkedProgress: Animatable<Float>` 驅動所有顏色**: 背景, 邊框, 色條, 徽章全部在 `drawBehind` 內 `lerpColor(unchecked, checked, progress)`, 不為每個顏色建立 `animateColorAsState`.
2. **脈衝在 `graphicsLayer { }` 內讀 `wavePulseScale.value`**; 卡片 / 色條 / 徽章三處用不同倍率共用同一個值.
3. **延遲用 `LaunchedEffect(resetWaveKey)` 內 `delay`**: 每列各自一個協程, 不需要中央排程器.
4. **只有 `visualChecked` (Boolean)觸發重組**, 一次轉換一次; 文字刪除線與字重依賴它.
5. **與時間戳對齊而非累加**: 列的建立時機不影響總時序.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
