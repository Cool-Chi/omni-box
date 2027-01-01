# 中心聚焦縮放的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
private fun computeCenterFocusMetrics(
    virtualPage: Int,
    pagerState: PagerState,
    fallbackViewportWidthPx: Int
): CenterFocusMetrics {
    val layoutInfo = pagerState.layoutInfo
    val pageSizePx = layoutInfo.pageSize
    val viewportWidthPx = if (layoutInfo.viewportSize.width > 0) layoutInfo.viewportSize.width else fallbackViewportWidthPx
    val rawSignedNorm = if (pageSizePx > 0 && viewportWidthPx > 0) {
        val pageStepPx = (pageSizePx + layoutInfo.pageSpacing).coerceAtLeast(1).toFloat()
        val containerCenterPx = viewportWidthPx * 0.5f
        val visiblePage = layoutInfo.visiblePagesInfo.firstOrNull { it.index == virtualPage }
        val pageOffsetPx = visiblePage?.offset?.toFloat()
            ?: layoutInfo.visiblePagesInfo.firstOrNull()?.let { anchor ->
                anchor.offset.toFloat() + (virtualPage - anchor.index) * pageStepPx
            }
            ?: (((virtualPage - pagerState.currentPage) - pagerState.currentPageOffsetFraction) * pageStepPx)
        val pageCenterPx = layoutInfo.beforeContentPadding + pageOffsetPx + pageSizePx * 0.5f
        ((pageCenterPx - containerCenterPx) / pageStepPx).coerceIn(-1f, 1f)
    } else {
        ((virtualPage - pagerState.currentPage) - pagerState.currentPageOffsetFraction).coerceIn(-1f, 1f)
    }
    val absDistance = rawSignedNorm.absoluteValue.coerceIn(0f, 1f)
    val easedDistance = smoothstep(0f, 1f, absDistance)
    return CenterFocusMetrics(rawSignedNorm, absDistance, easedDistance, focusWeight = 1f - easedDistance)
}
```

## Copyable Implementation Prompt (English)

```text
Implement zero-recomposition Center-focus Scaling on a Jetpack Compose HorizontalPager carousel:
1. Measure true container center in draw/layer phase using pagerState.layoutInfo: compare each page's visual center (beforeContentPadding + pageOffset + pageSize * 0.5f) against containerCenterPx (viewportSize.width * 0.5f, with .onSizeChanged fallback), normalized by (pageSize + pageSpacing) and clamped to [-1f, 1f]. Apply smoothstep easing to obtain easedDistance [0..1] and focusWeight = 1f - easedDistance. Never write per-frame layout measurements back to Composition state.
2. Apply layout-stable transforms inside .graphicsLayer {}: scaleX = lerp(1f, 0.90f, easedDistance), scaleY = lerp(1f, 0.86f, easedDistance), alpha = lerp(1f, 0.84f, easedDistance), bottom-anchored TransformOrigin(pivotX, 0.90f), and subtle +4dp side drop so shrinking side cards never overlap floating header controls and remain legible.
3. Keep inner Surface background and border constant to prevent per-page recompositions; render the subtle unfocused dim overlay (surfaceContainerLow at 0.14f * easedDistance) and smooth 1dp border color interpolation via .drawWithContent {}.
4. Decouple visual focus from business selection: drive live indicator motion from currentPage, but sync active card selection callback, keyboard/focus dismissal, and haptic feedback strictly in LaunchedEffect(settledPage). Intercept taps on non-center pages (virtualPage != currentPage) via a transparent matchParentSize overlay that animates them smoothly into center focus.
```
