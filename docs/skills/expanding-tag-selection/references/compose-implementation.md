# 標籤擠開與遠距預熱滑動的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
const val ACTIVE_SCALE = 1.08f

class TagReflow(var offset: Float = 0f, var lastLeft: Float? = null,
                var anim: TargetBasedAnimation<Float, AnimationVector1D>? = null, var start: Long = 0L)

@Composable
fun <T> ExpandingTagRow(
    items: List<T>, id: (T) -> Long,
    fractionOf: (index: Int) -> Float,           // 0..1, 於 Layout/Draw 階段讀取
    reflow: MutableMap<Long, TagReflow>, frameTick: () -> Long,
    scrollState: ScrollState, tag: @Composable (T) -> Unit,
) {
    Row(Modifier.fillMaxWidth()
        .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
        .drawWithContent {
            drawContent()
            if (scrollState.value < scrollState.maxValue) {
                val w = 32.dp.toPx().coerceAtMost(size.width)
                drawRect(Brush.horizontalGradient(listOf(Color.Black, Color.Transparent),
                    startX = size.width - w, endX = size.width),
                    Offset(size.width - w, 0f), Size(w, size.height), blendMode = BlendMode.DstIn)
            }
        }.horizontalScroll(scrollState)) {
        Layout(content = { items.forEach { key(id(it)) { tag(it) } } }) { ms, _ ->
            val ps = ms.map { it.measure(Constraints()) }
            val gap = 8.dp.toPx(); val extra = 4.dp.toPx()
            var x = 4.dp.toPx()
            val lefts = FloatArray(ps.size); val scales = FloatArray(ps.size); val ts = FloatArray(ps.size)
            ps.forEachIndexed { i, p ->
                val t = fractionOf(i).coerceIn(0f, 1f); ts[i] = t
                scales[i] = lerp(1f, ACTIVE_SCALE, t)
                val vw = p.width * scales[i]
                val vLeft = x + extra * t
                lefts[i] = vLeft + (vw - p.width) / 2f          // 未縮放的 layout 左緣
                x = vLeft + vw + extra * t + if (i < ps.lastIndex) gap else 0f
            }
            syncReflow(items.map(id), lefts, reflow)            // 順序改變才啟動 spring(0.78f, 460f)
            layout(x.roundToInt() + 4.dp.roundToPx(), ps.maxOf { it.height }) {
                frameTick()                                      // 只在 placement 訂閱逐幀 tick
                ps.forEachIndexed { i, p ->
                    p.placeRelativeWithLayer((lefts[i] + (reflow[id(items[i])]?.offset ?: 0f)).roundToInt(),
                        0, zIndex = 1f + ts[i]) {
                        scaleX = scales[i]; scaleY = scales[i]; transformOrigin = TransformOrigin(.5f, .5f)
                    }
                }
            }
        }
    }
}

fun syncReflow(ids: List<Long>, lefts: FloatArray, m: MutableMap<Long, TagReflow>) {
    ids.forEachIndexed { i, id ->
        val e = m.getOrPut(id) { TagReflow(lastLeft = lefts[i]) }
        val prev = e.lastLeft; e.lastLeft = lefts[i]
        if (prev != null && abs(prev - lefts[i]) > 0.5f) {
            val s = (e.offset + prev - lefts[i]).coerceIn(-420f, 420f)
            e.offset = s
            e.anim = TargetBasedAnimation(spring(0.78f, 460f), Float.VectorConverter, s, 0f); e.start = 0L
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Build a horizontally scrollable tag row in Jetpack Compose where the selected tag expands and pushes its neighbors apart. Selection is a continuous fraction t in [0,1] supplied as a lambda: for a Pager use t = 1 - abs(currentPage + currentPageOffsetFraction - index) clamped to 0..1; for a distant (multi-page) jump use a transition object with an Animatable progress p (tween 320ms): target tag t = p, source tag t = 1 - p, others 0, so the row warms up smoothly instead of passing through every intermediate tag. Use one custom Layout: measure each tag with unbounded constraints, scale = lerp(1, 1.08, t), add extra neighbor margin 4dp * t on both sides, base gap 8dp, edge padding 4dp, and place with placeRelativeWithLayer (scaleX/scaleY, center origin, zIndex = 1 + t). Tag padding lerps horizontally from 14dp to 18dp, vertical 9dp, min height 40dp; a count label fades in with alpha = ((t - 0.16) / 0.72) clamped, scale lerp(0.84, 1, t), anchored at its left-center. Only when the item ORDER or COUNT changes (reorder, add, remove) start a per-item compensation spring(dampingRatio 0.78, stiffness 460) from offset (previousNaturalLeft - newNaturalLeft), clamped to +/-420px; plain pager-driven width changes must follow 1:1 with no extra animation. Drive these springs manually with TargetBasedAnimation + withFrameNanos and publish a frame tick that is read ONLY inside the layout placement block. Auto-scroll the selected tag into view with 28dp margin using spring(0.88, 360). Fade the trailing edge with a 32dp horizontal gradient (Black to Transparent) drawn with BlendMode.DstIn inside a graphicsLayer using CompositingStrategy.Offscreen, only while more content exists to scroll. Provide the t value to drawBehind and BasicText color lambdas so scrolling never recomposes. ReducedMotion: scale fixed at 1, no compensation springs, scrollTo instead of animateScrollTo. Accessibility: Role.Tab + selected, left/right arrow keys move focus, Enter/Space selects, custom accessibility actions for move-left / move-right, visible keyboard focus ring.
```
