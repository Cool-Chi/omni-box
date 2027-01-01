# 幀同步微光骨架畫面的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
private const val MIN_SKELETON_MS = 700L

@Composable
fun rememberShimmerClock(enabled: Boolean): () -> Long {
    var elapsed by remember { mutableLongStateOf(0L) }
    if (enabled) LaunchedEffect(Unit) {
        var start = 0L
        while (true) withFrameNanos { n ->
            if (start == 0L) start = n
            elapsed = ((n - start) / 1_000_000L).coerceAtLeast(0L)
        }
    } else elapsed = 0L
    return remember { { elapsed } }                  // lambda: 僅在 Draw 階段呼叫
}

fun Modifier.shimmerBlock(
    index: Int, base: Color, sheen: Color, reduced: Boolean, clock: () -> Long,
    shape: Shape, durationMs: Int = 1000, staggerMs: Int = 80,
): Modifier = clip(shape).drawBehind {
    drawRect(base)
    if (reduced || size.width <= 0f || durationMs <= 0) return@drawBehind
    val local = clock() - index.toLong() * staggerMs
    if (local < 0L) return@drawBehind
    val progress = (local % durationMs).toFloat() / durationMs
    val startX = lerp(-2f * size.width, 2f * size.width, progress)
    drawRect(Brush.linearGradient(
        colorStops = arrayOf(0f to Color.Transparent, 0.5f to sheen, 1f to Color.Transparent),
        start = Offset(startX, 0f), end = Offset(startX + 2f * size.width, 0f)))
}

/** 最短顯示時間門檻: 資料太快就緒也要讓骨架至少停留 700ms */
@Composable
fun rememberSkeletonGate(dataReady: Boolean): Boolean {
    val shownAt = remember { SystemClock.uptimeMillis() }
    var show by remember { mutableStateOf(true) }
    LaunchedEffect(dataReady) {
        if (dataReady) {
            delay((MIN_SKELETON_MS - (SystemClock.uptimeMillis() - shownAt)).coerceAtLeast(0L))
            show = false
        }
    }
    return show
}
```

## Copyable Implementation Prompt (English)

```text
Implement a startup skeleton screen with a frame-synchronized shimmer in Jetpack Compose. Use ONE clock: a mutableLongStateOf elapsedMillis updated inside a LaunchedEffect loop with withFrameNanos ((frameNanos - startNanos) / 1_000_000). Expose it to children only as a () -> Long lambda that is invoked inside drawBehind, so the clock never triggers recomposition. Write a Modifier.shimmerBlock(blockIndex, baseColor, sheenColor, shape, ...) that clips to the shape, fills the base color, then computes localElapsed = elapsed - blockIndex * 80ms; if negative draw nothing extra; otherwise progress = (localElapsed % 1000) / 1000, startX = lerp(-2w, 2w, progress), endX = startX + 2w, and draw a horizontal linearGradient with stops 0 Transparent, 0.5 sheen, 1 Transparent. Colors: dark theme base White@6%, sheen White@10%; light theme base rgb(9,11,16)@9%, sheen White@20%. Assign block indexes top to bottom (tab strip 0-1, summary card 2-3, list rows 4 + min(row, 3)). Mirror the real layout 1:1 by placing the real text with alpha(0f) inside each block so no layout shift happens when real content replaces the skeleton; vary placeholder title width as 0.45 + (labelLength.coerceIn(2,16)/16)*0.42, clamped to 0.45..0.87. Add a minimum display gate: record the uptime when the skeleton first appears; when data becomes ready, delay for max(0, 700ms - elapsedSinceShown) before switching to real content, so cold starts never flash. Use cached real data for labels when available. Semantics: the container sets liveRegion = Polite plus a loading stateDescription, every inner block uses clearAndSetSemantics {}. ReducedMotion: do not start the clock, draw only the static base color. Disable user scrolling inside the skeleton lists and make sure it is not focusable.
```
