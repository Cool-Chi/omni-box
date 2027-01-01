# 鍵盤高度記憶首幀定錨彈窗的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
private val ENTER_EASING = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ImeAnchoredModalHost(
    visible: Boolean, sessionKey: Int, isTextInput: Boolean, reducedMotion: Boolean,
    onRequestClose: () -> Unit, panel: @Composable (progress: () -> Float) -> Unit,
) {
    val density = LocalDensity.current
    val ime = WindowInsets.ime; val nav = WindowInsets.navigationBars
    var remembered by remember { mutableFloatStateOf(with(density) { 300.dp.toPx() }) }   // 跨會話
    LaunchedEffect(density) {
        val min = with(density) { 120.dp.toPx() }
        snapshotFlow { (ime.getBottom(density) - nav.getBottom(density)).toFloat() }
            .collectLatest { extra -> if (extra > min) { delay(180L); remembered = extra } }
    }
    if (!visible) return

    val current = (ime.getBottom(density) - nav.getBottom(density)).coerceAtLeast(0).toFloat()
    val anchor = remember(sessionKey) { if (isTextInput) max(remembered, current) else 0f }
    val lift = remember(sessionKey) { Animatable(anchor) }          // 首幀即在最終位置
    val scrim = remember(sessionKey) { Animatable(0f) }
    val panelP = remember(sessionKey) { Animatable(0f) }
    var expectIme by remember(sessionKey) { mutableStateOf(isTextInput) }

    LaunchedEffect(sessionKey, reducedMotion) {
        if (reducedMotion) { scrim.snapTo(1f); panelP.snapTo(1f) } else coroutineScope {
            launch { scrim.animateTo(1f, tween(200, easing = LinearEasing)) }
            launch { panelP.animateTo(1f, tween(250, easing = ENTER_EASING)) }
        }
    }
    LaunchedEffect(expectIme, reducedMotion) {
        val target = if (expectIme) max(anchor, max(remembered, current)) else 0f
        if (expectIme && lift.value >= target - 1f) return@LaunchedEffect
        if (reducedMotion) lift.snapTo(target) else lift.animateTo(target, tween(220, easing = FastOutSlowInEasing))
    }

    Box(Modifier.fillMaxSize().zIndex(50f)) {
        Box(Modifier.fillMaxSize().graphicsLayer { alpha = scrim.value }
            .drawBehind { drawRect(Color.Black.copy(alpha = 0.48f)) }
            .pointerInput(sessionKey) { detectTapGestures { onRequestClose() } })
        Box(Modifier.fillMaxSize().padding(horizontal = 24.dp, vertical = 16.dp)
            .graphicsLayer { translationY = -lift.value * 0.5f }, Alignment.Center) {
            val dy = with(density) { 20.dp.toPx() }
            Box(Modifier.graphicsLayer {
                val p = panelP.value.coerceIn(0f, 1f)
                scaleX = lerp(0.92f, 1f, p); scaleY = scaleX
                translationY = (1f - p) * dy; alpha = p
            }) { panel { panelP.value } }
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Build an IME-anchored modal host for Jetpack Compose. Keep a rememberedImeExtraPx in the host (outliving individual modal sessions), initialised to 300dp. Observe imeExtra = WindowInsets.ime.bottom - WindowInsets.navigationBars.bottom via snapshotFlow().collectLatest; when imeExtra > 120dp, delay 180ms and store it. For a text-input modal, compute sessionAnchorImePx = max(rememberedImeExtraPx, currentImeExtraPx) at session start and create modalImeLiftAnim = Animatable(sessionAnchorImePx) so the very first frame is already at its final position. Do NOT use imePadding() on the centered panel (freeze background IME propagation); instead apply graphicsLayer { translationY = -modalImeLiftAnim.value * 0.5f }. Request focus and show the keyboard in the first frame of the session. If the actual IME later becomes taller, animate the lift to the new target with tween(220, FastOutSlowInEasing); when the keyboard is dismissed (button, system gesture, or imeExtra drops 12dp below its peak after exceeding 40dp), animate the lift back to 0 with the same tween so the panel glides to the screen center. Entrance: scrim alpha 0 to 1 over 200ms LinearEasing (max black alpha 0.48); panel progress 0 to 1 over 250ms with CubicBezierEasing(0.2, 0.8, 0.2, 1); panel scale lerp(0.92, 1, p), translationY lerp(20dp, 0, p), alpha p. Exit is 150ms. Pass progress to the panel as a () -> Float lambda read only in graphicsLayer. Scrim consumes touches (ignore touches within 28dp of the left/right edges so system back gestures still work); a tap (movement <= touchSlop) first dismisses the keyboard when IME is visible, an input is focused, or the IME closed within the last 280ms, otherwise closes the modal. Back button follows the same rule. Scope all state with remember(sessionKey). ReducedMotion: snapTo every animation. Accessibility: focus the cancel button first for destructive confirms, traversal group semantics, visible keyboard focus rings, Escape/Back closes.
```
