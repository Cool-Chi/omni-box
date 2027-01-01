---
name: ime-anchored-scoped-modal
description: '輸入型彈窗跨會話記憶軟鍵盤高度, 開啟首幀即定錨於鍵盤上方, 以 0.92f 縮放 + 20dp 位移進場, 消除鍵盤升起造成的二次跳動.'
---

# IME-Anchored Scoped Modal | 鍵盤高度記憶首幀定錨彈窗

> 來源: `ScopedModalOverlay.kt` (`ScopedModalHost`).

## 核心作用與適用場景

- **變化起點**: 彈窗開啟瞬間 (同時請求焦點與喚起鍵盤).
- **操作落點**: 局部遮罩層內的面板; 點遮罩 (邊緣 28dp 除外)先收鍵盤, 再次點才關閉.
- **誰跟著回應**: 遮罩淡入, 面板縮放上浮, 整個面板垂直抬升 `ime × 0.5`.
- **周圍是否讓位**: 背景頁面被遮罩攔截觸控與翻頁; 面板自己讓位給鍵盤.
- 適用: 新增/重新命名對話框, 任何"彈出即聚焦輸入"的 Dialog / BottomSheet.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 鍵盤額外高度 | `imeExtra = ime.bottom − navigationBars.bottom` (≥0) |
| 預設記憶值 | `defaultImeExtraPx = 300.dp.toPx()` |
| 記憶更新 | `snapshotFlow{imeExtra}.collectLatest`: `imeExtra > 120.dp` 時 `delay(180ms)` 後寫入 `rememberedImeExtraPx` (防動畫途中半截值) |
| 首幀錨點 | `sessionAnchorImePx = if (文字輸入彈窗) max(rememberedImeExtraPx, currentImeExtraPx) else 0f`; `modalImeLiftAnim = Animatable(sessionAnchorImePx)`, **初始值即錨點, 無需動畫** |
| 抬升位移 | `translationY = −modalImeLiftAnim.value × 0.5f` (置中面板上移鍵盤高度的一半, 即剛好落在可視區中央) |
| 目標抬升 | `max(sessionAnchor, remembered, 當前 IME)`; 若 `value < target − 1f` 才補動畫 (`tween(220, FastOutSlowInEasing)`) |
| 鍵盤收起 | `expectImeForModal=false` → `modalImeLiftAnim → 0f` (`tween(220, FastOutSlowInEasing)`), 面板平滑回到中央 |
| 手動收鍵盤偵測 | 超過 `40.dp` 視為已開; 之後若 `!imeVisible \|\| imeExtra < peak − 12.dp` → 解除鎖定, 清焦點 |
| 進場縮放/位移 | `MODAL_START_SCALE = 0.92f`, `MODAL_TRANSLATE_Y = 20.dp` (由下往上) |
| 進場時長 | 遮罩 `MODAL_SCRIM_ENTER_MS = 200` (`LinearEasing`); 面板 `MODAL_PANEL_ENTER_MS = 250` (`CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)`) |
| 退場 | `MODAL_EXIT_MS = 150` (遮罩 Linear, 面板同上貝茲) |
| 遮罩 | 最大 alpha `MODAL_SCRIM_MAX_ALPHA = 0.48f`, `zIndex(50f)` |
| 關閉邏輯 | 返回鍵/點遮罩: `imeExtra > 24.dp \|\| isImeVisible \|\| expectIme \|\| 有輸入焦點 \|\| 280ms 內剛收過鍵盤` → 先收鍵盤; 否則關閉 |
| 點遮罩判定 | `dist ≤ touchSlop` 才算點擊; 起點距左右邊緣 `< 28.dp` 放行 (不攔截系統返回手勢) |
| ReducedMotion | 遮罩/面板 `snapTo`; 抬升 `snapTo` |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **面板進場全走 `panelProgressProvider: () -> Float`**: 縮放 `lerp(0.92f, 1f, progress)`, 位移 `lerp(20.dp, 0, progress)`, alpha 皆在 `graphicsLayer` 內讀取, 動畫期間 0 重組.
2. **抬升用 `graphicsLayer { translationY }`, 不用 `imePadding()`**: 避免鍵盤動畫每幀重測, 並"凍結背景 IME 傳遞": 置中面板不吃 IME inset, 只吃 `Animatable`.
3. **遮罩 alpha 走 `graphicsLayer { alpha = scrim.value }`**, 色塊在 `drawBehind` 繪製, 不隨 alpha 重組.
4. **IME 觀測在 `snapshotFlow`**: 把 inset 變化轉為 Flow, 僅在符合門檻時更新記憶值.
5. **session 隔離**: 所有 state 用 `remember(sessionKey)`, 每次開窗重置, 記憶值則留在 Host 層跨會話保存.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
