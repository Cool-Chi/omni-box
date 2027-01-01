# 多波次圓形擴散主題切換的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
private const val SNAP_SCALE = 0.6f
private class Wave(val origin: Offset, val maxR: Float, val r: Animatable<Float, AnimationVector1D>,
                   var frozen: ImageBitmap? = null, var job: Job? = null)

@Composable
fun RadialRevealHost(onToggle: () -> Unit, durationMs: Int = 400,
    content: @Composable (trigger: (Offset) -> Unit, preCapture: () -> Unit) -> Unit) {
    val gc = LocalGraphicsContext.current; val d = LocalDensity.current; val ld = LocalLayoutDirection.current
    val scope = rememberCoroutineScope()
    val live = remember(gc) { gc.createGraphicsLayer() }; val snap = remember(gc) { gc.createGraphicsLayer() }
    var size by remember { mutableStateOf(IntSize.Zero) }
    val waves = remember { mutableStateListOf<Wave>() }
    var base by remember { mutableStateOf<ImageBitmap?>(null) }
    var pre by remember { mutableStateOf<Deferred<ImageBitmap>?>(null) }
    val mutex = remember { Mutex() }
    val path = remember { Path() }

    fun record() = snap.record(d, ld, IntSize((size.width * SNAP_SCALE).roundToInt().coerceAtLeast(1),
        (size.height * SNAP_SCALE).roundToInt().coerceAtLeast(1))) {
        scale(SNAP_SCALE, SNAP_SCALE, pivot = Offset.Zero) { drawLayer(live) }
    }
    fun start(bmp: ImageBitmap, o: Offset) {
        val w = size.width.toFloat(); val h = size.height.toFloat()
        val origin = if (o.isSpecified && o.x in 0f..w && o.y in 0f..h) o else Offset(w / 2, h / 2)
        val maxR = hypot(max(origin.x, w - origin.x), max(origin.y, h - origin.y))
        val top = waves.lastOrNull()
        if (top != null && top.frozen == null) top.frozen = bmp else if (base == null) base = bmp
        val wave = Wave(origin, maxR, Animatable(0f)).also { waves.add(it) }
        onToggle()                                       // 先凍結舊畫面, 再同步提交新主題
        wave.job = scope.launch {
            withFrameNanos { }
            wave.r.animateTo(maxR, tween(durationMs.coerceIn(200, 700), easing = EaseOut))
            val idx = waves.indexOf(wave)
            for (i in 0 until idx) waves[i].job?.cancel()
            if (idx > 0) waves.removeRange(0, idx)
            waves.remove(wave); if (waves.isEmpty()) base = null else wave.frozen?.let { base = it }
        }
    }
    val trigger: (Offset) -> Unit = { o -> scope.launch { mutex.withLock {
        val bmp = pre?.takeIf { !it.isCancelled }?.await() ?: run { record(); snap.toImageBitmap() }
        pre = null; start(bmp, o) } } }
    val preCapture = { if (!mutex.isLocked && size.width > 0) { record(); pre = scope.async { snap.toImageBitmap() } } }

    Box(Modifier.fillMaxSize().onSizeChanged { size = it }) {
        Box(Modifier.fillMaxSize().drawWithContent {
            live.record { this@drawWithContent.drawContent() }
            if (waves.isEmpty()) drawLayer(live)
        }) { content(trigger, preCapture) }
        val b = base
        if (b != null && waves.isNotEmpty()) Spacer(Modifier.fillMaxSize().drawBehind {
            val dst = IntSize(size.width.roundToInt(), size.height.roundToInt())
            drawImage(b, dstSize = dst, filterQuality = FilterQuality.Low)
            waves.forEach { w -> if (w.r.value > 0f) {
                path.rewind(); path.addOval(Rect(w.origin, w.r.value))
                clipPath(path, ClipOp.Intersect) { w.frozen?.let { drawImage(it, dstSize = dst, filterQuality = FilterQuality.Low) } ?: drawLayer(live) }
            } }
        })
    }
}
```

## Copyable Implementation Prompt (English)

```text
Implement a multi-wave radial theme transition container in Jetpack Compose. Wrap the app content in a Box that records its content into a GraphicsLayer (liveLayer) via drawWithContent. Expose three callbacks to children: triggerTransition(originInRoot: Offset), onPreCapture(), onCancelPreCapture(). On PointerDown of the toggle button call onPreCapture: record a downsampled snapshot (scale 0.6, pivot Zero) of liveLayer into a second GraphicsLayer and start an async toImageBitmap(); skip this if a transition is already locked by a Mutex, if size is zero, or if ReducedMotion is on; cancel it on pointer cancel. Track a theme epoch counter so a pre-captured bitmap is only used if it was taken in the current epoch. On trigger, guard with a Mutex (triggerMutex); use the finished pre-capture when available, otherwise wait one frame and capture synchronously. Then: lock the old frame as a snapshot, commit the new theme synchronously, and animate a radius Animatable from 0 to R = hypot(max(x, W - x), max(y, H - y)) using the pointer position as center (fallback to the screen center if the origin is unspecified or outside bounds), tween(duration 400ms default, clamped to 200..700, EaseOut), after one withFrameNanos. Draw an overlay: the old snapshot as the base layer, then for each active wave clip to a circle at its origin with its current radius and draw its frozen bitmap, or the live layer if it has none. Equivalently, you may draw the old image with ClipOp.Difference of the circle so the old theme is punched out. Support overlapping waves: a new wave freezes the previous top wave's content; when a wave finishes, cancel and drop older waves and promote its bitmap to the base. Never scale page content; both layers keep identical size and position. Reuse a single Path (rewind + addOval), draw bitmaps with FilterQuality.Low. Provide a LocalThemeTransitioning flag so children use snap() for color animations while a wave runs. ReducedMotion (animators disabled or duration scale 0, observed live): clear all waves and switch instantly. Release both GraphicsLayers on dispose. The toggle button must remain keyboard operable (Enter/Space) and expose Role.Switch semantics.
```
