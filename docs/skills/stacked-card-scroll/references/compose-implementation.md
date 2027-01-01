# 雙向卡片深度堆疊捲動的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
const val MAX_DEPTH = 3f; const val FADE_DEPTH = 4f; const val SCALE_STEP = 0.04f

/** 於 layout{} placement 區塊呼叫: 回傳 (placedTop, scale, alpha, originY, depth) */
fun stackItem(
    rawTop: Float, h: Float, gap: Float, peek: Float, activeMax: Float,
    topPinY: Float, bottomPinBottomY: Float, enabled: Boolean,
): FloatArray {
    val stride = (h + gap).coerceAtLeast(1f)
    val topD = if (enabled && rawTop < topPinY) (topPinY - rawTop) / stride else 0f
    val botD = if (enabled && rawTop + h > bottomPinBottomY) (rawTop + h - bottomPinBottomY) / stride else 0f
    val isTop = topD > 0f && topD >= botD; val isBottom = !isTop && botD > 0f
    val depth = if (isTop) topD else if (isBottom) botD else 0f
    val scale = (1f - SCALE_STEP * depth.coerceIn(0f, FADE_DEPTH)).coerceAtLeast(0.75f)
    val alpha = if (depth <= MAX_DEPTH) 1f else (1f - (depth - MAX_DEPTH)).coerceIn(0f, 1f)
    val vis = depth.coerceAtMost(activeMax); val tuck = (depth - activeMax).coerceAtLeast(0f) * peek * 0.5f
    return when {
        isTop -> floatArrayOf(topPinY - peek * vis + tuck, scale, alpha, 0f, depth)
        isBottom -> floatArrayOf(bottomPinBottomY + peek * vis - tuck - h, scale, alpha, 1f, depth)
        else -> floatArrayOf(rawTop, scale, alpha, 0.5f, depth)
    }
}

@Composable
fun <T> StackedList(items: List<T>, key: (T) -> Any, state: StackedState, peek: Dp = 8.dp, gap: Dp = 10.dp,
                    row: @Composable (T, StackedSlot) -> Unit) {
    Layout(Modifier.fillMaxSize().clipToBounds().scrollable(state.scrollable, Orientation.Vertical, reverseDirection = true),
        content = { items.forEach { key(key(it)) { row(it, state.slot(key(it))) } } }) { ms, c ->
        val ps = ms.map { it.measure(c.copy(minHeight = 0)) }
        val tops = FloatArray(ps.size); var y = 0f
        ps.forEachIndexed { i, p -> tops[i] = y; y += p.height + gap.toPx() }
        layout(c.maxWidth, c.maxHeight) {
            state.frameTick.longValue                               // 只在 placement 訂閱
            val peekPx = peek.toPx(); val maxScroll = (y - gap.toPx() - c.maxHeight).coerceAtLeast(0f)
            val scroll = state.scroll.floatValue.coerceIn(0f, maxScroll)
            val stride = ((y / ps.size) - peekPx).coerceAtLeast(1f)
            val topPin = peekPx * (scroll / stride).coerceIn(0f, MAX_DEPTH)
            val botPin = c.maxHeight - peekPx * ((maxScroll - scroll) / stride).coerceIn(0f, MAX_DEPTH)
            ps.forEachIndexed { i, p ->
                val r = stackItem(tops[i] + state.reflowOffset(i) - scroll, p.height.toFloat(), gap.toPx(),
                    peekPx, MAX_DEPTH, topPin, botPin, maxScroll > 0.5f)
                state.slot(i).depth.floatValue = r[4]
                p.placeRelativeWithLayer(0, r[0].roundToInt(), zIndex = 10f - r[4]) {
                    scaleX = r[1]; scaleY = r[1]; alpha = r[2]; transformOrigin = TransformOrigin(0.5f, r[3])
                }
            }
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Build a bidirectional stacked-card scroll container in Jetpack Compose using a single custom Layout (no SubcomposeLayout). Own the scroll offset in a state object (MutableFloatState) driven by Modifier.scrollable with reverseDirection = true; read all scroll/overscroll/animation-tick states ONLY inside the layout placement block so scrolling and keyboard-inset changes cause zero recomposition and zero remeasure. Cards are measured once at full width and laid out linearly with a 10dp gap. In placement, cards that leave the viewport edges are pinned and compressed into at most 3 stacked layers: peekStep = 8dp per layer, topPinY = topBound + peek * clamp(scroll / effectiveStride, 0, 3), bottomPinBottomY = bottomBound - peek * clamp(remainingScroll / effectiveStride, 0, 3), effectiveStride = averageStride - peek. Depth = overflow distance / (cardHeight + gap), taking the larger of top and bottom. MAX_STACK_DEPTH = 3 (reduced further if the viewport is too small to leave 78dp for the center), scale = max(0.75, 1 - 0.04 * depth), alpha stays 1 up to depth 3 then falls to 0 at depth 4 (hide beyond 4.1), extra depth beyond the active max tucks in by peek * 0.5. Use transform origin (0.5, 0) for top stack, (0.5, 1) for bottom stack, zIndex = 10 - depth. Apply via placeRelativeWithLayer. Expose each card's depth through a per-key slot state (write only when it changes by more than 0.004) and let cards read a stackDepthProvider lambda to draw a black dimming overlay inside graphicsLayer: alpha = clamp(depth * step, 0, max) with step 0.11 / max 0.42 in dark theme and 0.055 / 0.22 in light theme. A card with depth > 0.35 counts as compressed: tapping it must call scrollToExpandItem(index), which scrolls it fully into view while leaving room for the remaining stack layers, animated with spring(dampingRatio 0.85, stiffness 340). When the item key list changes (insert, delete, reorder) start a per-key reflow spring(0.8, 380) from offset (previousNaturalTop - newNaturalTop), driven by a withFrameNanos loop that exits when idle. A pinned expanded key (e.g. the item being edited) is forced to scale 1, alpha 1, zIndex 20 and clamped inside the visible bounds. Pre-allocate and reuse buffers for per-item values. ReducedMotion: half scale step, no reflow springs, no overscroll. Accessibility: expose verticalScrollAxisRange and a scrollBy semantic action, PageUp/PageDown scroll 75% of the viewport, Arrow keys scroll one card, and compressed cards remain operable through their expand action.
```
