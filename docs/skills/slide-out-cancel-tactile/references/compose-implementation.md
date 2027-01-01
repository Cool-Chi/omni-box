# 按鈕按壓下沉與滑出取消的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
private val CANCEL_DIST = 44.dp
private const val SINK_SCALE = 0.94f
private val SINK_Y = 1.5.dp
private const val HOLD_LOCK_MS = 70L

fun computePressStrength(x: Float, y: Float, w: Float, h: Float, radius: Float): Float {
    val dx = when { x < 0f -> -x; x > w -> x - w; else -> 0f }
    val dy = when { y < 0f -> -y; y > h -> y - h; else -> 0f }
    if (dx == 0f && dy == 0f) return 1f
    if (radius <= 0.5f) return 0f
    return (1f - hypot(dx, dy) / radius).coerceIn(0f, 1f).pow(1.35f)
}

fun Modifier.tactileClickable(shape: Shape, reducedMotion: Boolean, onClick: () -> Unit): Modifier = composed {
    val scope = rememberCoroutineScope(); val density = LocalDensity.current
    val slop = LocalViewConfiguration.current.touchSlop
    val onClickState by rememberUpdatedState(onClick)
    val p = remember { Animatable(0f) }
    var job by remember { mutableStateOf<Job?>(null) }
    val radius = with(density) { CANCEL_DIST.toPx() }; val sinkY = with(density) { SINK_Y.toPx() }
    fun go(to: Float, d: Float, k: Float) { job?.cancel()
        job = scope.launch { if (reducedMotion) p.snapTo(to) else p.animateTo(to, spring(d, k, 0.002f)) } }

    this.graphicsLayer {
        val v = p.value.coerceIn(0f, 1f)
        if (!reducedMotion && v > 0.001f) {
            scaleX = lerp(1f, SINK_SCALE, v); scaleY = scaleX; translationY = lerp(0f, sinkY, v)
        }
    }.clip(shape).drawWithContent {
        drawContent(); val v = p.value
        if (v > 0.001f) drawRect(Color.Black.copy(alpha = 0.14f * v))
    }.pointerInput(reducedMotion) {
        awaitEachGesture {
            val down = awaitFirstDown(requireUnconsumed = true)
            var locked = false; var slopEarly = false; var inside = true
            go(1f, 0.85f, 920f)
            while (true) {
                val main = awaitPointerEvent(PointerEventPass.Main).changes.firstOrNull { it.id == down.id }
                if (main == null || main.isConsumed) { go(0f, 0.82f, 620f); break }
                if (!locked && !slopEarly) {
                    if (main.uptimeMillis - down.uptimeMillis >= HOLD_LOCK_MS) locked = true
                    else if (abs(main.position.x - down.position.x) > slop) slopEarly = true
                }
                if (locked) main.consume()
                val c = awaitPointerEvent(PointerEventPass.Final).changes.firstOrNull { it.id == down.id } ?: break
                val w = size.width.toFloat(); val h = size.height.toFloat()
                inside = c.position.x in 0f..w && c.position.y in 0f..h
                if (!c.pressed) { go(0f, 0.82f, 620f); if (inside) onClickState(); break }
                if (!inside) { job?.cancel(); scope.launch { p.snapTo(computePressStrength(c.position.x, c.position.y, w, h, radius)) } }
                else if (p.targetValue < 0.999f) go(1f, 0.85f, 880f)
            }
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Create a reusable Modifier.slideOutCancelClickable for Jetpack Compose that gives buttons a tactile press with slide-out cancel. Keep ONE Animatable<Float> pressStrength (0..1). In graphicsLayer: scale = lerp(1, 0.94, p) and translationY = lerp(0, 1.5dp, p) with a center pivot; in drawWithContent overlay black with alpha = maxAlpha * p (0.14 light theme, 0.24 dark theme, overridable). On pointer down animate to 1 with spring(dampingRatio 0.85, stiffness 920, visibilityThreshold 0.002). On release or cancel animate to 0 with spring(0.82, 620, 0.002). Use awaitEachGesture with awaitFirstDown(requireUnconsumed = true), then loop reading PointerEventPass.Main (to detect consumption and to lock) and PointerEventPass.Final (final position and release). Gesture lock: after 70ms of holding, consume Main-pass changes so parent scroll/pager does not steal the gesture; but if horizontal movement exceeds touchSlop before 70ms, do not lock and let the parent scroll. While the finger is outside the element bounds, stop using springs and snapTo(strength) every move, where dx/dy are the distances outside the bounds, dist = hypot(dx, dy), strength = (1 - dist / 44dp).coerceIn(0,1) ^ 1.35; at 44dp or more the element is fully restored. If the finger returns inside, animate back to 1 with spring(0.85, 880). Fire onClick only when the pointer is released inside the bounds and no long press fired; releasing outside is a cancel (call onPressCancelled). Long press: after the system long-press timeout, if still inside, rest the animation and call onLongClick. Use rememberUpdatedState for all callbacks so pointerInput never restarts, and cancel animation jobs in onDispose. ReducedMotion: no scale or translation, snapTo 1 inside and 0 outside, keep only the dim overlay. Accessibility: focusable, Enter/NumpadEnter/Space (repeatCount 0) triggers onClick, semantics role + onClick + optional onLongClick + disabled state, and a visible keyboard focus ring (12% tint fill + 3dp outline) shown only after keyboard navigation.
```
