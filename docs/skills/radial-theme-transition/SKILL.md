---
name: radial-theme-transition
description: '以觸控點為圓心, 最遠角為半徑的多波次圓形擴散主題切換; PointerDown 預擷取 0.6f 降取樣離螢幕快照, 用 ClipOp 裁出新舊主題而不縮放頁面.'
---

# Radial Theme Transition | 多波次圓形擴散主題切換

> 來源: `RadialThemeTransitionContainer.kt`.

## 核心作用與適用場景

- **變化起點**: 使用者按下主題切換鈕的實際觸控座標 (`originInRoot`).
- **操作落點**: 整個容器畫面; 新主題以圓形從起點往外揭露, 舊主題以凍結快照留在底下.
- **誰跟著回應**: 整個內容樹 (新主題已同步提交, 圓形內是即時畫面, 圓形外是舊快照).
- **周圍是否讓位**: 不讓位, 不縮放, 兩層尺寸位置完全一致, 僅裁切.
- 適用: 亮/暗主題切換, 兩個完整視圖互換, 需要連點多次仍不閃爍的全域換膚.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 快照降取樣 | `SNAPSHOT_SCALE = 0.6f`, `snapW = round(w × 0.6)`, `drawLayer(liveLayer)` 於 `scale(0.6, pivot = Zero)` 內錄製到 `snapshotLayer`; 顯示時以 `FilterQuality.Low` 放大回 `dstSize` |
| 預擷取 | `onPreCapture` (PointerDown 時呼叫): 非 ReducedMotion, `!triggerMutex.isLocked`, 尺寸 > 0 才執行; `scope.async { snapshotLayer.toImageBitmap() }`; `onCancelPreCapture` 取消 |
| 預擷取有效條件 | `capturedEpoch == committedThemeEpoch && drawnThemeEpoch == committedThemeEpoch` (主題世代一致才可用) |
| 防抖 | `triggerMutex: Mutex`: 預擷取未完成時, `triggerMutex.withLock { 必要時 withFrameNanos{} → await 或現擷 }`; 已鎖定時預擷取直接跳過 |
| 半徑 | `R = hypot(max(X, W − X), max(Y, H − Y))` (觸控點到最遠角距離); 圓心不在 `0..W × 0..H` 或 `fromClick=false` → 退為畫面中心 |
| 時長 / 曲線 | `durationMillis` 預設 `400`, `coerceIn(200, 700)`; `tween(EaseOut)`; 動畫前先 `withFrameNanos {}` 對齊一幀 |
| 波次 | `RevealWave(id, origin, maxRadius, radiusAnim, frozenBitmap, job)`; 新波加入時, 前一波 (頂層)若無 `frozenBitmap` 就拿到本次快照作為被覆蓋的舊畫面; `baseSnapshotBitmap` 為最底層 |
| 波次完成 | 移除所有更舊波, 取消其 job; 剩餘無波則清 `baseSnapshotBitmap`, 否則把 `promotedBitmap` 升為 base |
| 挖空語意 | 繪製順序: 底圖 → 每一波 `clipPath(Oval(origin, radius), ClipOp.Intersect) { frozenBitmap 或 liveLayer }`. 每一波的"外側"等於被後一波覆蓋前的舊內容, 等價於舊畫面以反向圓形 (`ClipOp.Difference`)被挖空; 規格要求之反向挖空可改寫為 `clipPath(path, ClipOp.Difference) { drawImage(old) }` |
| 降級 | `ReducedMotion` → 清除所有波與快照, `fallbackAlpha.snapTo(1f)`, 直接切換; 尺寸為 0 → 可選 `fallbackAlpha 0.55 → 1` (`tween(120, EaseOut)`) |
| ReducedMotion 判定 | `!ValueAnimator.areAnimatorsEnabled() \|\| ANIMATOR_DURATION_SCALE == 0f`, 以 `ContentObserver` 即時監聽 |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **內容樹只錄製一次**: `drawWithContent` 內把 `drawContent()` 錄進 `liveLayer` (`GraphicsLayer`), 動畫期間內容不重組, 不重測.
2. **半徑由 `Animatable` 在 Draw 階段讀取**: 覆蓋層 `Spacer.drawBehind` 直接讀 `wave.radiusAnim.value`, 每幀只重繪.
3. **`Path` 重用**: 單一 `clipPath` 物件以 `rewind()` + `addOval` 重建.
4. **昂貴工作離開主執行緒前置**: 快照在 PointerDown 就開始 `toImageBitmap()`, 點擊完成時通常已就緒 (`fastBitmap` 快路徑, 零等待).
5. **`LocalThemeTransitioning` CompositionLocal** 通知子元件凍結自己的色彩動畫 (`snap()`), 避免與圓形揭露疊加.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
