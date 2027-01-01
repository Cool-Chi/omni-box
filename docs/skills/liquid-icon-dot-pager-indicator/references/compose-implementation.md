# 液態圖示⇄圓點無極切換指示條的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
// Inside clipToBounds() track Box:
// Layer 1 (Bottom interactive Row): weight(1f) slots with slideOutCancelClickable + minimalist 13.dp Icons
// Layer 2 (Middle opaque pill Box matchParentSize):
//   .drawBehind {
//       val (l, r) = computeLiquidRange(size.width)
//       drawRoundRect(color = primary, topLeft = Offset(l, 0f), size = Size(r - l, size.height), cornerRadius = CornerRadius(size.height / 2f))
//   }
// Layer 3 (Top clipped dots Row matchParentSize):
//   .clearAndSetSemantics {}.drawWithContent {
//       val (l, r) = computeLiquidRange(size.width)
//       path.reset(); path.addRoundRect(RoundRect(l, 0f, r, size.height, CornerRadius(size.height / 2f)))
//       clipPath(path) { drawContent() }
//   } // inside: 4 equal weight(1f) boxes each containing a 6.dp CircleShape onPrimary dot
```

## Copyable Implementation Prompt (English)

```text
Implement a 3-layer zero-recomposition liquid icon-to-dot pager indicator in Jetpack Compose (22dp pill height, 156dp width, 4 equal-width segments):
1. Architecture (Bottom -> Middle -> Top inside a clipToBounds track Box):
   - Layer 1 (Interactive): Row of 4 equal weight(1f) Role.Tab slots using slideOutCancelClickable(sinkScale=1f, maxDeepenAlpha=0.08f), each displaying a minimalist 13dp outline/line icon in onSurfaceVariant. Measure segment (left, right) bounds in onGloballyPositioned only when changed.
   - Layer 2 (Opaque Liquid Mask): matchParentSize Box drawing an opaque primary capsule via drawBehind, completely masking any underlying icon pixels within [left, right].
   - Layer 3 (Minimalist Dot Overlay): non-interactive matchParentSize Row (clearAndSetSemantics) of 4 equal weight(1f) centered 6dp solid onPrimary circles, clipped strictly to the exact same liquid pill RoundRect via clipPath in drawWithContent (reuse a single Path).
2. Physics & Drag Pre-Stretch:
   - Drive leadingEdge and trailingEdge Animatable<Float>s with liquid-tab-indicator asymmetric springs (fast = spring(0.82, 550, 0.5), slow = spring(0.88, 380, 0.5); right movement uses slow leading + fast trailing, reversed when moving left). Supports wrap-around sweeps across the full track.
   - In Draw phase only (reading pagerState.currentPageOffsetFraction while dragging on settledPage), extend the leading or trailing edge in the drag direction up to 44% of one segment width; hold that stretch across the page-flip boundary and snap-absorb it into the target edge inside LaunchedEffect before launching the asymmetric springs so handoff has 0px discontinuity. Snap on init or ReducedMotion.
```
