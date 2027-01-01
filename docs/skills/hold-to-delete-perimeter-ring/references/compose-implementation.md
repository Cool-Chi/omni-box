# 長按外圈進度環刪除的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
fun buildClockwisePath(w: Float, h: Float, cornerR: Float, stroke: Float, out: Path) {
    out.reset()
    val half = stroke / 2f
    val l = half; val t = half; val r = (w - half).coerceAtLeast(l + 1f); val b = (h - half).coerceAtLeast(t + 1f)
    val cr = cornerR.coerceIn(0f, min((r - l) / 2f, (b - t) / 2f))
    out.moveTo((l + r) / 2f, t); out.lineTo(r - cr, t)
    if (cr > 0f) out.arcTo(Rect(r - 2 * cr, t, r, t + 2 * cr), -90f, 90f, false)
    out.lineTo(r, b - cr)
    if (cr > 0f) out.arcTo(Rect(r - 2 * cr, b - 2 * cr, r, b), 0f, 90f, false)
    out.lineTo(l + cr, b)
    if (cr > 0f) out.arcTo(Rect(l, b - 2 * cr, l + 2 * cr, b), 90f, 90f, false)
    out.lineTo(l, t + cr)
    if (cr > 0f) out.arcTo(Rect(l, t, l + 2 * cr, t + 2 * cr), 180f, 90f, false)
    out.close()
}

fun Modifier.holdToDelete(ring: Animatable<Float, AnimationVector1D>, exit: Animatable<Float, AnimationVector1D>,
    scope: CoroutineScope, haptic: HapticFeedback, ringColor: Color, cornerR: Float, strokePx: Float,
    onDelete: () -> Unit): Modifier = composed {
    val path = remember { Path() }; val seg = remember { Path() }; val pm = remember { PathMeasure() }
    var cached by remember { mutableStateOf(Size.Zero) }; var job by remember { mutableStateOf<Job?>(null) }
    fun rewind() { job?.cancel(); job = scope.launch { val c = ring.value
        if (c > 0f) ring.animateTo(0f, tween((300 * c).roundToInt().coerceIn(80, 300), easing = LinearEasing)) } }

    this.graphicsLayer { val e = exit.value; scaleX = lerp(1f, 0.88f, e); scaleY = scaleX; alpha = 1f - e }
    .drawBehind {
        val p = ring.value.coerceIn(0f, 1f)
        if (p > 0.001f) {
            if (cached != size) { cached = size; buildClockwisePath(size.width, size.height, cornerR, strokePx, path); pm.setPath(path, false) }
            seg.reset(); pm.getSegment(0f, pm.length * p, seg, true)
            drawPath(seg, ringColor, style = Stroke(strokePx, cap = StrokeCap.Round))
        }
    }.pointerInput(Unit) { awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = true); var engaged = false; var cancelled = false
        job?.cancel()
        val hold = scope.launch {
            delay(150L); if (cancelled) return@launch
            engaged = true; haptic.performHapticFeedback(HapticFeedbackType.LongPress)
            ring.animateTo(1f, tween(((1f - ring.value) * 1000f).roundToInt().coerceAtLeast(1), easing = LinearEasing))
            if (!cancelled && ring.value >= 0.999f) {
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                exit.animateTo(1f, tween(160, easing = LinearEasing)); onDelete()
            }
        }
        job = hold
        while (true) {
            val c = awaitPointerEvent(PointerEventPass.Final).changes.firstOrNull { it.id == down.id }
            val inside = c != null && c.position.x in 0f..size.width.toFloat() && c.position.y in 0f..size.height.toFloat()
            if (c == null || c.isConsumed || !inside || !c.pressed) { cancelled = true; if (engaged || !inside) rewind() else hold.cancel(); break }
        }
    } }
}
```

## Copyable Implementation Prompt (English)

```text
Implement a hold-to-delete perimeter ring for a rounded-rect card (corner radius 24dp) in Jetpack Compose. On pointer down start a 150ms timer; if the finger is still pressed inside the card after 150ms, fire LongPress haptic feedback and animate a single Animatable ringProgress from its current value to 1 with LinearEasing and duration (1 - current) * 1000ms. Draw the ring in drawBehind: build a clockwise perimeter Path inset by strokeWidth/2 starting at the top-edge midpoint (top edge, top-right arc -90deg sweep 90, right edge, bottom-right arc 0/90, bottom edge, bottom-left arc 90/90, left edge, top-left arc 180/90, close), cache the Path and PathMeasure and rebuild only when the size changes, then each frame pathMeasure.getSegment(0, length * progress, segmentPath, startWithMoveTo = true) and drawPath with colorScheme.error, stroke 2.5dp, StrokeCap.Round. While the ring is visible, dim the base border to outlineVariant at 45% alpha. If the user releases, leaves the card bounds, or the event is consumed by someone else before completion, cancel the fill and rewind linearly with duration clamp(300ms * currentProgress, 80, 300ms). A release before 150ms with movement <= touchSlop is a normal tap. When progress reaches 0.999, fire TextHandleMove haptics, animate exitProgress 0 to 1 over 160ms linear (scale lerp(1, 0.88), alpha lerp(1, 0)) and only then call onDelete(); under ReducedMotion call onDelete() immediately. Card press scale: 0.97 while pressed, 1.0 otherwise, spring(0.8, 380). Read ring and exit values only in drawBehind / graphicsLayer, keep a single Job reference cancelled on new gestures and on dispose, and skip the gesture when a child button is pressed or when the card is in a compressed/stacked state. Accessibility: the hold gesture must have a non-gesture alternative (custom accessibility action "Delete" or a delete button with confirmation), keyboard users get Delete/Backspace on a focused card, visible focus ring, and announce the removal afterwards.
```
