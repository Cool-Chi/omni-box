---
name: neighbor-ripple-wave
description: '單一項目狀態變更時, 向前後相鄰項目 (最多 9 層)發射錯峰衝擊波 (每層延遲 35ms, 持續 320ms, 衰減率 0.48f, 最多 3 道同時活躍), 讓鄰居產生微位移與縮放共鳴而不改變真實狀態.'
---

# Neighbor Ripple Wave | 鄰近項目波紋連動回饋

> 來源: `StackedCardScrollLayout.kt` (`triggerNeighborRipple`, `NeighborRippleWave`, placement 內波形計算).

## 核心作用與適用場景

- **變化起點**: 被切換的那一項 (`sourceKey`).
- **操作落點**: 該項本身, 輕微放大; 鄰居不被操作.
- **誰跟著回應**: 上下相鄰項目按距離延遲, 衰減地被"推開再回位"並輕微放大.
- **周圍是否讓位**: 是, 但只是視覺位移 (`placeRelativeWithLayer`), 不改 layout, 不改狀態.
- 適用: 勾選/開關列表, 設定列, 任何希望"這一下有連動感"的密集列表.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 層間延遲 | `RIPPLE_LAYER_DELAY_NANOS = 35_000_000` (每遠一層晚 35ms) |
| 單層持續 | `RIPPLE_TOGGLE_DURATION_NANOS = 320_000_000` (320ms) |
| 最大距離 | `RIPPLE_MAX_EFFECTIVE_DISTANCE = 9`, 實際 `min(max(anchorIndex, count−1−anchorIndex), 9)` |
| 衰減 | `attenuation = exp(−0.48 × (distance − 1))` (`RIPPLE_ATTENUATION_RATE = 0.48f`); `< 0.02f` (`RIPPLE_MIN_ATTENUATION`)略過 |
| 同時活躍波 | `RIPPLE_MAX_ACTIVE_WAVES = 3`, 超過先移除最舊一道 |
| 強度 | `intensity.coerceIn(0.1f, 1.5f)`, 預設 1f |
| 本地時間 | `localElapsed = elapsed − distance × 35ms`; 僅在 `0 < local < 320ms` 作用; `u = local / 320ms` |
| 縮放包絡 | `scaleEnv = (sin(πu) × (1 − u) × 1.74).coerceIn(0,1)` |
| 推移包絡 | `pushWave = sin(1.45πu) × (1 − u)² × 2.01` (先推開, 略回彈, 衰減為 0) |
| 源項 (distance=0) | `scaleAdd += 0.012 × intensity × stackVisibility × scaleEnv`, 不位移 |
| 鄰居 | `offsetY += direction × maxPush × weight × pushWave`; `scaleAdd += 0.014 × weight × scaleEnv`; `weight = intensity × attenuation × stackVisibility`; `direction = −1` (上方)/ `+1` (下方) |
| 最大推移 | `maxRipplePushPx = 6.dp`; 總偏移夾 `±(6.dp × 1.35)`; `scaleAdd` 夾 `0..0.028` |
| 堆疊可見度 | `stackVisibility = (1 − depth / 2.5).coerceIn(0,1)`; 被壓縮進堆疊的卡片不抖動 (`< 0.01` 略過) |
| 源項消失 | 來源 key 已不在列表 (例如被刪除)→ 以 `anchorIndex − 0.5` 為虛擬來源, `distance = ceil(\|diff\|)` |
| 生命週期 | `maxLife = maxEffectiveDistance × 35ms + 320ms`; 超過即移除; `startNanos` 在第一次 frame tick 才賦值 |
| ReducedMotion | `triggerNeighborRipple` 直接 return; placement 內不計算 |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **波形計算全在 `layout { }` placement 區塊**: 以 `animFrameNanos` (`MutableLongState`)為 frame tick, 只失效 placement, 不重組不重測.
2. **波以 `ArrayList<NeighborRippleWave>` (容量 4)管理**, 純物件, 不進 Snapshot state; 喚醒靠 `MutableSharedFlow(extraBufferCapacity = 1, DROP_OLDEST)`.
3. **`withFrameNanos` 迴圈只在 `hasActiveAnimations()` 為真時運行**, 閒置時協程自動結束.
4. **位移與縮放走 `placeRelativeWithLayer`**, 不改變真實排版位置, 不影響手勢命中.
5. **真實狀態零干擾**: 波紋只疊加視覺偏移, `item.isChecked` 等業務狀態獨立.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
