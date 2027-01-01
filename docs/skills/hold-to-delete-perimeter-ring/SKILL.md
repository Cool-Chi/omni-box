---
name: hold-to-delete-perimeter-ring
description: '按住 150ms 後觸發長按震動, 沿圓角膠囊外框順時針以 PathMeasure 於 1000ms 線性繪製紅色進度環, 中途放開 300ms 內線性退回, 填滿後 160ms 縮放淡出並刪除.'
---

# Hold-to-Delete Perimeter Ring | 長按外圈進度環刪除

> 來源: `CapsuleComponents.kt` (`CapsuleCheckItemRow` 長按刪除, `buildClockwisePerimeterPath`).

## 核心作用與適用場景

- **變化起點**: 卡片按下點; 按住滿 150ms 才進入"保持中".
- **操作落點**: 整張卡片; 紅色弧線沿外框跑滿一圈 = 確認刪除.
- **誰跟著回應**: 外框底環變淡, 紅環順時針推進, 放開/移出時紅環倒退; 刪除時卡片縮放淡出.
- **周圍是否讓位**: 本動效不讓位; 刪除後由外層列表重排補位.
- 適用: 不想跳確認對話框的危險操作 (刪除, 清空); 用"時間成本"取代二次確認.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 狀態機 | `Idle → Pressed(<150ms) → HoldEngaged(環填充) → Deleting` ; 任何時刻放開/移出/被消費 → `Rewind → Idle` |
| 起始延遲 | `delay(150L)` 後仍未取消才 `holdEngaged = true` 並 `HapticFeedbackType.LongPress` |
| 填充 | `holdRingProgress: Animatable(0f)`; `fillDuration = (1 − start) × 1000ms` (從當前值接續); `tween(LinearEasing)` → 1f |
| 退回 | `rewindDuration = (300 × current).roundToInt().coerceIn(80, 300)`; `tween(LinearEasing)` → 0f |
| 觸發刪除 | 填充完成且 `progress ≥ 0.999f && !isDeleting` → 觸覺 `TextHandleMove`; `deleteExitProgress.animateTo(1f, tween(160, Linear))` 後呼叫 `onDelete`; ReducedMotion 直接刪除 |
| 退出視覺 | `scale = pressScale × lerp(1f, 0.88f, exit)`; `alpha = lerp(1f, 0f, exit)` |
| 按下縮放 | `animateFloatAsState`: 按下 `0.97f`, 拖曳浮起 `1.03f`, 其餘 `1f`; `spring(0.8f, 380f)` |
| 環幾何 | 圓角 `24.dp`; 線寬 `2.5.dp`, `StrokeCap.Round`; 路徑內縮 `strokeWidth/2`; 起點為**頂邊中點**, 順序: 頂邊→右上弧→右邊→右下弧→底邊→左下弧→左邊→左上弧→close |
| 弧線角度 | 右上 `-90° +90°`, 右下 `0° +90°`, 左下 `90° +90°`, 左上 `180° +90°`; `r = cornerRadius.coerceIn(0, min(w,h)/2)` |
| 進度繪製 | `pathMeasure.getSegment(0, totalLen × progress, dest, startWithMoveTo = true)`, 色 `colorScheme.error` |
| 底環 | 環出現時邊框改為 `outlineVariant@0.45`; 平常邊框寬 `lerp(1.5, 1, checked).dp` (拖曳時 `2.dp`) |
| 取消條件 | 手指移出邊界, 事件被他人消費, 放開 (未刪除); 移動超過 `touchSlop` 放開則不視為點擊 |
| 衝突處理 | 子按鈕 `isChildButtonPressed` 時略過; 壓縮堆疊卡改走展開點擊, 不啟動長按 |
| 快取 | 尺寸改變才 `buildClockwisePerimeterPath` + `pathMeasure.setPath` |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **`holdRingProgress` 只在 `drawBehind` 讀取**: 1 秒的環動畫期間 0 重組.
2. **`Path` / `PathMeasure` / 區段 `Path` 皆 `remember` 持有**, 尺寸不變時完全不重建; 每幀只 `reset()` + `getSegment`.
3. **刪除退出走 `graphicsLayer { }`** (scale + alpha), 不使用 `AnimatedVisibility`.
4. **`isPressed` 為僅有的重組狀態**, 驅動 `pressScale` 的 `animateFloatAsState` (讀取點在 graphicsLayer).
5. **協程管理**: `holdAnimJob` 單一引用, 新手勢與 `onDispose` 皆取消.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
