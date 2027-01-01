# 錯峰波浪批次狀態切換的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
/** 呼叫端: 依列表索引產生錯峰延遲 */
fun waveDelayMs(index: Int): Int = (20 + index * 35).coerceAtMost(560)

@Composable
fun <T> StaggeredToggleRow(
    checked: Boolean,                 // 資料層真實狀態 (已立即更新)
    waveKey: Int, waveDelayMs: Int?, waveTriggeredAt: Long,
    reducedMotion: Boolean, content: @Composable (progress: () -> Float, pulse: () -> Float) -> Unit,
) {
    val inWave = !reducedMotion && waveKey > 0 && waveDelayMs != null && waveTriggeredAt > 0L &&
        SystemClock.uptimeMillis() - waveTriggeredAt < waveDelayMs + 450L
    var visualChecked by remember { mutableStateOf(if (inWave) true else checked) }
    var consumedKey by remember { mutableIntStateOf(0) }
    var waiting by remember { mutableStateOf(false) }
    val pulse = remember { Animatable(1f) }
    val progress = remember { Animatable(if (visualChecked) 1f else 0f) }

    if (waveKey > 0) LaunchedEffect(waveKey) {
        val delayMs = waveDelayMs ?: return@LaunchedEffect
        if (waveKey == consumedKey || reducedMotion) return@LaunchedEffect
        val elapsed = (SystemClock.uptimeMillis() - waveTriggeredAt).coerceAtLeast(0L)
        if (elapsed >= delayMs + 450L) return@LaunchedEffect
        consumedKey = waveKey; waiting = true; visualChecked = true; pulse.snapTo(1f)
        delay((delayMs - elapsed).coerceAtLeast(0L))
        if (!waiting) return@LaunchedEffect
        visualChecked = false; waiting = false
        pulse.animateTo(1.045f, spring(dampingRatio = 0.7f, stiffness = 900f))
        pulse.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 360f))
    }
    LaunchedEffect(checked) {                                    // 資料層同步, 但等待波次時不提前取消
        if (checked) { waiting = false; visualChecked = true; pulse.snapTo(1f) }
        else if (reducedMotion || !(waveKey > 0 && waveDelayMs != null && (waveKey != consumedKey || waiting)))
            visualChecked = false
    }
    LaunchedEffect(visualChecked, reducedMotion) {
        val t = if (visualChecked) 1f else 0f
        if (reducedMotion) progress.snapTo(t) else progress.animateTo(t, spring(0.8f, 380f))
    }
    content({ progress.value }, { pulse.value })
}
```

## Copyable Implementation Prompt (English)

```text
Implement a staggered bulk-reset wave for a list of toggle rows in Jetpack Compose. When the user taps "Reset all", update the underlying data immediately (all items become unchecked in the database/state), but keep each row's VISUAL state checked until its personal delay elapses. The caller computes per-row delay = min(20ms + index * 35ms, 560ms) from top to bottom and passes resetWaveKey (increments per wave), resetDelayMs and resetTriggeredAtMillis (uptimeMillis at tap) to every row. Each row keeps its own visualChecked flag and a lastConsumedWaveKey. In a LaunchedEffect(resetWaveKey): compute elapsed = now - triggeredAt; skip if elapsed >= delay + 450ms or the key was already consumed or ReducedMotion is on; otherwise set visualChecked = true, wait max(0, delay - elapsed) (so recomposition or late scrolling never restarts the timeline), then set visualChecked = false and run a pulse: Animatable scale to 1.045 with spring(dampingRatio 0.7, stiffness 900), then back to 1 with spring(dampingRatio 0.45, stiffness 360). On first composition, if the row is within an active wave, initialise visualChecked = true to avoid flashing unchecked. If the data becomes checked again while waiting, cancel the wait and follow the data. Drive all color changes (background, border, accent bar, badge) from ONE Animatable checkedProgress animated with spring(0.8, 380), lerping colors inside drawBehind, and fade row content alpha from 1 to 0.45. Apply the pulse in graphicsLayer: card scale = pulse, accent bar scaleY = 1 + (pulse - 1) * 2.2 and scaleX = 1 + 0.5 * that extra, badge scale = 1 + (pulse - 1) * 1.8. Only the Boolean visualChecked may cause recomposition (strikethrough, font weight). ReducedMotion: no wave, no pulse, snapTo final state. Accessibility: stateDescription follows visualChecked, custom click action label "Mark checked/unchecked", live announcement of the bulk result once rather than per row.
```
