# 液態分段指示器的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
@Composable
fun LiquidSegmentedControl(
    labels: List<String>, selectedIndex: Int, onSelect: (Int) -> Unit,
    indicatorColor: Color, selectedColor: Color, unselectedColor: Color,
    modifier: Modifier = Modifier, reducedMotion: Boolean = false,
) {
    val bounds = remember(labels.size) { mutableStateMapOf<Int, Pair<Float, Float>>() }
    val lead = remember { Animatable(0f) }
    val trail = remember { Animatable(0f) }
    var inited by remember { mutableStateOf(false) }
    var last by remember { mutableIntStateOf(selectedIndex) }
    val target = bounds[selectedIndex]

    LaunchedEffect(selectedIndex, target, reducedMotion) {
        val (l, r) = target ?: return@LaunchedEffect
        if (!inited || reducedMotion || selectedIndex == last) {
            lead.snapTo(l); trail.snapTo(r); inited = true; last = selectedIndex; return@LaunchedEffect
        }
        val right = (l + r) / 2f >= (lead.value + trail.value) / 2f
        last = selectedIndex
        val fast = spring<Float>(0.82f, 550f, 0.5f)
        val slow = spring<Float>(0.88f, 380f, 0.5f)
        coroutineScope {
            launch { lead.animateTo(l, if (right) slow else fast) }
            launch { trail.animateTo(r, if (right) fast else slow) }
        }
    }

    val path = remember { Path() }
    Box(modifier.clip(RoundedCornerShape(50)).padding(4.dp)) {
        Box(Modifier.clipToBounds().drawBehind {
            if (!inited) return@drawBehind
            val a = min(lead.value, trail.value).coerceIn(0f, size.width)
            val b = max(lead.value, trail.value).coerceIn(a, size.width)
            if (b - a > 0.5f) drawRoundRect(indicatorColor, Offset(a, 0f), Size(b - a, size.height),
                CornerRadius(size.height / 2))
        }) {
            Row(Modifier.fillMaxWidth()) { // 底層: 可互動
                labels.forEachIndexed { i, t ->
                    Box(Modifier.weight(1f)
                        .onGloballyPositioned { c -> val x = c.positionInParent().x
                            bounds[i] = x to (x + c.size.width) }
                        .clickable { onSelect(i) }.padding(12.dp, 8.dp), Alignment.Center
                    ) { Text(t, color = unselectedColor) }
                }
            }
            Row(Modifier.fillMaxWidth().clearAndSetSemantics {}.drawWithContent { // 疊層: 只在膠囊內可見
                if (!inited) return@drawWithContent
                val a = min(lead.value, trail.value); val b = max(lead.value, trail.value)
                path.reset(); path.addRoundRect(RoundRect(a, 0f, b, size.height, CornerRadius(size.height / 2)))
                clipPath(path) { this@drawWithContent.drawContent() }
            }) { labels.forEach { t -> Box(Modifier.weight(1f).padding(12.dp, 8.dp), Alignment.Center) { Text(t, color = selectedColor) } } }
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Implement a liquid segmented control in Jetpack Compose. A pill-shaped indicator slides between 2-4 segments. Drive it with two independent Animatable<Float> values, leadingEdge (left) and trailingEdge (right), measured in pixels relative to the track. Use asymmetric springs: fast = spring(dampingRatio 0.82, stiffness 550, visibilityThreshold 0.5) and slow = spring(dampingRatio 0.88, stiffness 380, visibilityThreshold 0.5). When moving right, animate the leading edge with slow and the trailing edge with fast (the pill stretches, then settles); when moving left, swap the two. Detect direction by comparing the center of the current pill with the center of the target segment. Snap (no animation) on first layout, when only the segment size changed, or when ReducedMotion is on. If the user taps again mid-flight, call animateTo on the same Animatables so velocity carries over. Read the Animatable values only inside drawBehind / drawWithContent, never during composition. Render the label row twice: a bottom interactive row with the unselected color, and a top non-interactive row (clearAndSetSemantics) with the selected color, clipped via clipPath to the indicator's rounded rect (corner radius = height / 2, reuse a single Path, skip drawing if width <= 0.5px). Measure segment bounds with onGloballyPositioned and only write to state when the value changes. Container: fully rounded, 4dp padding, 4dp spacing, 12dp x 8dp item padding. Touch feedback per segment: darken overlay up to alpha 0.08, no scale, cancel the tap if the finger slides out. Accessibility: Role.Tab + selected + selectableGroup (or Role.Button for navigation use), Enter/Space activates the focused segment, and a visible keyboard focus ring.
```
