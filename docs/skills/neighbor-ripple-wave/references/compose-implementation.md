# 鄰近項目波紋連動回饋的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
const val LAYER_DELAY = 35_000_000L; const val DURATION = 320_000_000L
const val MAX_DIST = 9; const val ATTEN = 0.48f; const val MIN_ATTEN = 0.02f; const val MAX_WAVES = 3

class RippleWave(val sourceKey: Any, val anchorIndex: Int, val intensity: Float,
                 val maxDistance: Int, var startNanos: Long = 0L)

class RippleHost {
    val waves = ArrayList<RippleWave>(4); var frameNanos = 0L
    val tick = mutableLongStateOf(0L)                         // 只在 placement 讀取
    val signal = MutableSharedFlow<Unit>(0, 1, BufferOverflow.DROP_OLDEST)

    fun trigger(keys: List<Any>, source: Any, intensity: Float = 1f, reduced: Boolean = false) {
        if (reduced) return
        val a = keys.indexOf(source); if (a < 0) return
        if (waves.size >= MAX_WAVES) waves.removeAt(0)
        waves += RippleWave(source, a, intensity.coerceIn(0.1f, 1.5f), min(max(a, keys.size - 1 - a), MAX_DIST))
        signal.tryEmit(Unit)
    }
    fun advance(now: Long) {
        frameNanos = now
        waves.removeAll { w -> if (w.startNanos == 0L) w.startNanos = now
            now - w.startNanos >= w.maxDistance * LAYER_DELAY + DURATION }
        tick.longValue = now
    }
    /** 回傳 (offsetY, scaleAdd); 於 placement 對每個 index 呼叫 */
    fun sample(index: Int, keys: List<Any>, visibility: Float, maxPushPx: Float): Pair<Float, Float> {
        var dy = 0f; var ds = 0f
        if (visibility <= 0.01f) return 0f to 0f
        for (w in waves) {
            if (w.startNanos == 0L) continue
            val src = keys.indexOf(w.sourceKey)
            val diff = if (src >= 0) index - src else index - (w.anchorIndex - 0.5f).toInt()
            val dist = if (src >= 0) abs(diff) else abs(diff).coerceAtLeast(1)
            if (dist > MAX_DIST) continue
            val local = frameNanos - w.startNanos - dist * LAYER_DELAY
            if (local !in 1L until DURATION) continue
            val u = local.toFloat() / DURATION
            val env = (sin(u * PI.toFloat()) * (1f - u) * 1.74f).coerceIn(0f, 1f)
            if (dist == 0) { ds += 0.012f * w.intensity * visibility * env; continue }
            val att = exp(-ATTEN * (dist - 1)); if (att < MIN_ATTEN) continue
            val push = sin(u * PI.toFloat() * 1.45f) * (1f - u) * (1f - u) * 2.01f
            val weight = w.intensity * att * visibility
            dy += (if (diff < 0) -1f else 1f) * maxPushPx * weight * push; ds += 0.014f * weight * env
        }
        return dy.coerceIn(-maxPushPx * 1.35f, maxPushPx * 1.35f) to ds.coerceIn(0f, 0.028f)
    }
}
// LaunchedEffect: host.signal.collect { while (host.waves.isNotEmpty()) withFrameNanos { host.advance(it) } }
```

## Copyable Implementation Prompt (English)

```text
Add a neighbor ripple wave to a vertical list in Jetpack Compose. When one item toggles, call triggerNeighborRipple(sourceKey, intensity = 1f) (ignored under ReducedMotion). Keep at most 3 active waves (drop the oldest) as plain objects in an ArrayList, each with sourceKey, anchorIndex, intensity clamped to 0.1..1.5, durationNanos = 320ms and maxEffectiveDistance = min(max(anchorIndex, count - 1 - anchorIndex), 9). Drive time with a withFrameNanos loop that runs only while waves exist (woken by a MutableSharedFlow with extraBufferCapacity 1 and DROP_OLDEST) and publishes a frame tick (MutableLongState) that is read ONLY inside the layout placement block; remove a wave when elapsed >= maxDistance * 35ms + 320ms and assign startNanos on its first frame. In placement, for each visible item and each wave: distance = |index - sourceIndex| (if the source no longer exists, use a virtual source at anchorIndex - 0.5 and distance = ceil(|diff|) >= 1), skip if distance > 9, localElapsed = elapsed - distance * 35ms, act only when 0 < localElapsed < 320ms, u = localElapsed / 320ms. scaleEnv = clamp(sin(pi*u) * (1-u) * 1.74, 0, 1). The source item (distance 0) only gets scaleAdd += 0.012 * intensity * visibility * scaleEnv. Neighbors: attenuation = exp(-0.48 * (distance - 1)), skip if below 0.02; pushWave = sin(1.45*pi*u) * (1-u)^2 * 2.01; weight = intensity * attenuation * visibility; offsetY += direction * 6dp * weight * pushWave (direction -1 above the source, +1 below); scaleAdd += 0.014 * weight * scaleEnv. Clamp total offset to +/-(6dp * 1.35) and scaleAdd to 0..0.028. visibility = clamp(1 - depth/2.5, 0, 1) so cards compressed into a stack do not jiggle. Apply with placeRelativeWithLayer (translation via y, scaleX/scaleY = baseScale * (1 + scaleAdd)); never change measured layout, hit-testing positions, or the items' real state. ReducedMotion: no ripple at all. Accessibility: the ripple is purely decorative, add no semantics and do not announce it; real state changes keep their own stateDescription.
```
