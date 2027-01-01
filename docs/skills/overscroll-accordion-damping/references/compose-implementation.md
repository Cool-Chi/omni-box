# 列表邊界手風琴阻尼回彈的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
const val SLOPE = 0.55f; const val BASE_RATIO = 0.76f; const val STRETCH_RATIO = 0.24f; const val SPAN = 5f

fun visualOf(raw: Float, max: Float): Float {
    if (abs(raw) < 0.01f || max <= 0f) return 0f
    val s = SLOPE * abs(raw)
    return sign(raw) * (max * s) / (max + s)
}
fun rawOf(visual: Float, max: Float): Float {
    if (abs(visual) < 0.01f || max <= 0f) return 0f
    val v = abs(visual).coerceAtMost(max * 0.96f)
    return sign(visual) * (max * v) / (SLOPE * (max - v)).coerceAtLeast(0.001f)
}
fun itemOffset(visual: Float, index: Int, count: Int): Float {
    if (abs(visual) <= 0.05f) return 0f
    val dist = if (visual > 0f) index else (count - 1 - index).coerceAtLeast(0)
    val t = (dist / SPAN).coerceIn(0f, 1f); val ease = 1f - (1f - t) * (1f - t)
    return visual * (BASE_RATIO + STRETCH_RATIO * ease)
}

class OverscrollState(val maxVisual: Float) {
    val scroll = mutableFloatStateOf(0f); var maxScroll = 0f
    val raw = mutableFloatStateOf(0f); val visual = mutableFloatStateOf(0f)
    var flinging = false

    val scrollable = ScrollableState { delta ->
        var rest = delta
        val cur = visual.floatValue
        if (abs(cur) > 0.001f && (cur > 0f) == (rest > 0f)) {            // 反向 → 先收回
            val use = min(abs(rest), abs(cur) / SLOPE)
            val nv = if (cur > 0f) (cur - use * SLOPE).coerceAtLeast(0f) else (cur + use * SLOPE).coerceAtMost(0f)
            visual.floatValue = if (abs(nv) < 0.05f) 0f else nv; raw.floatValue = rawOf(visual.floatValue, maxVisual)
            rest -= sign(rest) * use
        }
        val target = (scroll.floatValue + rest).coerceIn(0f, maxScroll)
        val leftover = rest - (target - scroll.floatValue); scroll.floatValue = target
        if (abs(leftover) > 0.001f && !flinging) {                        // 邊界 → 阻尼累積
            raw.floatValue = (raw.floatValue - leftover).coerceIn(-maxVisual * 14f, maxVisual * 14f)
            visual.floatValue = visualOf(raw.floatValue, maxVisual); delta
        } else delta - leftover
    }

    suspend fun springToZero(velocity: Float) = animate(visual.floatValue, 0f, velocity,
        spring(dampingRatio = 1f, stiffness = 420f, visibilityThreshold = 0.25f)) { v, _ ->
        visual.floatValue = v.coerceIn(-maxVisual, maxVisual); raw.floatValue = rawOf(visual.floatValue, maxVisual) }
}
// FlingBehavior: 撞界後 springToZero((-remaining * 0.55f).coerceIn(-maxVisual * 22f, maxVisual * 22f))
```

## Copyable Implementation Prompt (English)

```text
Implement a custom overscroll for a custom scroll container in Jetpack Compose (do not use the platform OverscrollEffect). Use a ScrollableState whose consume callback clamps scroll to [0, maxScroll] and accumulates any leftover delta at the boundary into a raw overscroll value (clamped to +/- maxVisual * 14, with maxVisual = 72dp) only while the finger is dragging (not during fling or programmatic scroll). Convert raw to visual with an asymptotic damping curve: scaled = 0.55 * |raw|; visual = maxVisual * scaled / (maxVisual + scaled), so the initial slope is 0.55 and visual never exceeds maxVisual; also implement the inverse function (clamp visual to 96% of max) and the derivative slope = 0.55 * (max / (max + 0.55 * |raw|))^2. When the gesture reverses direction while overscrolled, consume the overscroll first at slope 0.55 before scrolling normally. Distribute the visual offset across items as an accordion: each item's translation = visual * (0.76 + 0.24 * easeOut(t)), t = clamp(distanceFromEdgeInItems / 5, 0, 1), easeOut(t) = 1 - (1 - t)^2, counting from the top for positive overscroll and from the bottom for negative. Apply it in the layout placement block by adding to each item's y, reading the overscroll state only there (zero recomposition). On release animate visual to 0 with spring(dampingRatio 1.0, stiffness 420, visibilityThreshold 0.25), updating raw via the inverse function each frame. Provide a custom FlingBehavior: if already overscrolled and flinging away from the list, convert velocity with the current derivative (clamped to +/-1400 px/s) and spring back; otherwise run the default fling with an isFlinging flag, then if residual velocity (> 80 px/s) hits a boundary, spring from impactVelocity = -residual * 0.55 clamped to +/-(maxVisual * 22), mapping each frame through the damping curve so it never jumps outside it. Auto-settle when isScrollInProgress becomes false with leftover overscroll. Disable everything under ReducedMotion or when an item is pinned for editing. Accessibility: keep semantic scrollBy and axis range, keyboard PageUp/PageDown, and never let overscroll hide focused content.
```
