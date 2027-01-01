# 局部模態彈窗過渡的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
@Composable
fun ScopedModalContainer(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    reducedMotion: Boolean = false,
    content: @Composable () -> Unit
) {
    val progress = remember { Animatable(0f) }
    var isRendered by remember { mutableStateOf(visible) }
    val panelFocusRequester = remember { FocusRequester() }

    LaunchedEffect(visible) {
        if (visible) {
            isRendered = true
            if (reducedMotion) {
                progress.snapTo(1f)
            } else {
                progress.animateTo(
                    targetValue = 1f,
                    animationSpec = tween(
                        durationMillis = 220,
                        easing = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1.0f)
                    )
                )
            }
        } else if (isRendered) {
            if (reducedMotion) {
                progress.snapTo(0f)
            } else {
                progress.animateTo(
                    targetValue = 0f,
                    animationSpec = tween(durationMillis = 150, easing = FastOutLinearInEasing)
                )
            }
            isRendered = false
        }
    }

    if (isRendered) {
        BackHandler(enabled = visible) { onDismissRequest() }
        LaunchedEffect(Unit) { runCatching { panelFocusRequester.requestFocus() } }

        Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            // 1. Scrim 遮罩層 (無位移, 無縮放)
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer { alpha = (progress.value * (220f / 180f)).coerceIn(0f, 1f) }
                    .background(Color(0xFF07080A).copy(alpha = 0.62f))
                    .pointerInput(Unit) { detectTapGestures { onDismissRequest() } }
            )
            // 2. Panel 面板層 (8.dp 位移 + 0.98f 縮放 + 焦點容器)
            Box(
                modifier = Modifier
                    .widthIn(max = 300.dp)
                    .padding(20.dp)
                    .focusRequester(panelFocusRequester)
                    .focusable()
                    .semantics { isTraversalGroup = true }
                    .graphicsLayer {
                        val t = progress.value
                        alpha = t
                        translationY = (1f - t) * 8.dp.toPx()
                        scaleX = 0.98f + 0.02f * t
                        scaleY = 0.98f + 0.02f * t
                    }
                    .background(Color(0xFF12151A), RoundedCornerShape(18.dp))
                    .border(1.dp, Color(0xFFEDEEF0).copy(alpha = 0.1f), RoundedCornerShape(18.dp))
                    .padding(20.dp)
            ) {
                content()
            }
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Plaintext
Use the Scoped Modal Entry & Exit interaction pattern in my existing interface. Preserve the current visual style, layout language, and component structure. Do not rewrite unrelated components. Implement the trigger, state changes, start and end states, motion behavior, responsive behavior, keyboard accessibility, touch support, and reduced-motion fallback described below:

Create a scoped modal overlay component that renders inside its nearest positioned parent container rather than covering the full viewport. When triggered, animate a backdrop scrim (background rgba(7, 8, 10, 0.62)) from opacity 0 to 1 over 180ms using a linear easing curve with zero translation and zero scaling. Simultaneously, animate a centered modal panel (max-width 300px, background #12151a, 1px border rgba(237, 238, 240, 0.1), border-radius 18px, padding 20px, shadow 0 24px 60px rgba(0, 0, 0, 0.55)) from opacity 0 to 1, translateY(8px) to 0, and scale(0.98) to 1 over 220ms using cubic-bezier(0.2, 0.8, 0.2, 1). Animate only transform and opacity properties to maintain compositor-only rendering. When closing via scrim click or Escape key, reverse the exact properties over 150ms for both scrim and panel before unmounting. On the initial open frame, focus the panel container directly, establish a strict keyboard focus trap with dialog accessibility semantics, and restore focus to the previously active trigger element upon closing. For reduced-motion preferences, collapse durations to <=1ms, apply final states in the same frame, and unmount immediately on close.
```
