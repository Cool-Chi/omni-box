# 進度條物理過衝回彈的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
@Composable
fun rememberSpringProgress(target: Float): () -> Float {
    val anim = remember { Animatable(target) }
    LaunchedEffect(target) {
        anim.animateTo(target.coerceIn(0f, 1f),               // 真實值精準 clamp
            spring(dampingRatio = 0.65f, stiffness = 320f))   // 欠阻尼 → 過衝
    }
    return remember { { anim.value } }                         // lambda: 僅 Draw 階段讀取
}

@Composable
fun SpringProgressBar(progressProvider: () -> Float, accent: Color, track: Color,
                      segments: Int, divider: Color, modifier: Modifier = Modifier) {
    val trackPath = remember { Path() }
    Canvas(modifier.fillMaxWidth().height(14.dp).graphicsLayer {
        val over = (progressProvider() - 1f).coerceAtLeast(0f)
        scaleX = 1f + over * 0.08f; scaleY = 1f + over * 0.45f
        transformOrigin = TransformOrigin(0.5f, 0.5f)
    }) {
        val corner = CornerRadius(size.height / 2f)
        trackPath.reset(); trackPath.addRoundRect(RoundRect(0f, 0f, size.width, size.height, corner))
        drawRoundRect(track, cornerRadius = corner)
        val p = progressProvider().coerceIn(0f, 1f)
        if (p > 0.002f) clipPath(trackPath) {
            drawRoundRect(accent, Offset(size.width * p - size.width, 0f), Size(size.width, size.height), corner)
        }
        if (segments in 2..20) for (i in 1 until segments) {
            val w = 2.5.dp.toPx()
            drawRect(divider, Offset(size.width * i / segments - w / 2f, 0f), Size(w, size.height))
        }
    }
}

@Composable
fun rememberBadgePulse(done: Int, reduced: Boolean): Animatable<Float, AnimationVector1D> {
    val pulse = remember { Animatable(1f) }; var prev by remember { mutableIntStateOf(done) }
    LaunchedEffect(done, reduced) {
        val old = prev; prev = done
        if (reduced) { pulse.snapTo(1f); return@LaunchedEffect }
        if (done != old) pulse.snapTo(if (done > old) 1.18f else 0.90f)
        pulse.animateTo(1f, spring(dampingRatio = 0.4f, stiffness = 420f))
    }
    return pulse      // 使用端: Modifier.graphicsLayer { scaleX = pulse.value; scaleY = pulse.value; transformOrigin = TransformOrigin(0f, 0.7f) }
}
```

## Copyable Implementation Prompt (English)

```text
Build a spring-driven progress bar in Jetpack Compose that overshoots slightly and settles. Keep the real progress strictly within 0f..1f in business logic and animate a display value with one Animatable using spring(dampingRatio = 0.65, stiffness = 320) so it is underdamped (about 7% overshoot). Pass the value to the UI as a () -> Float lambda (progressProvider) that is read only inside Canvas draw and graphicsLayer blocks, so the spring causes redraws but never recomposition. Draw a 14dp-tall pill track (surfaceContainerHighest); the fill is a full-width rounded rect translated by (fillWidth - width) and clipped to the track path so the leading edge stays round; draw the fill only when clamped progress > 0.002. In graphicsLayer apply over = max(progress - 1, 0): scaleX = 1 + over * 0.08, scaleY = 1 + over * 0.45 around the center so the bar swells slightly on overshoot. When total is 2..20 draw 2.5dp divider lines at i/total. Add a count headline with a badgePulse Animatable: when the completed count increases snapTo 1.18, when it decreases snapTo 0.90, then animateTo(1) with spring(dampingRatio 0.4, stiffness 420), transform origin (0, 0.7). Switch the accent color from tertiary to primary when uncheckedCount == 0 && total > 0, via animateColorAsState with spring(0.8, 380), but use snap() while a theme transition is running or ReducedMotion is on. Reuse a single Path object. ReducedMotion: pulse snapTo(1), no overshoot (clamp the display value), colors snap. Accessibility: expose progressBarRangeInfo semantics with the clamped value, a text description such as "3 of 8 done", and announce completion once when it reaches 100%.
```
