# 漸進蓄力與單軸無縫卡片展開的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
private fun smoothstep(e0: Float, e1: Float, x: Float): Float {
    val t = ((x - e0) / (e1 - e0)).coerceIn(0f, 1f)
    return t * t * (3f - 2f * t)
}

@Composable
fun ProgressiveHoldExpandableCard(
    phase: PanelPhase,
    onTriggeredByHold: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable (pProvider: () -> Float) -> Unit
) {
    val holdCharge = remember { Animatable(0f) }
    val transition = remember { Animatable(0f) }
    // ... pointerInput: delay(80) -> parallel haptic pulse loop + holdCharge.animateTo(1f, 420ms Linear) -> complete haptic & open;
    // early release cancels job & rewinds holdCharge to 0f in 180ms.
    // Surface modifiers read holdCharge.value & transition.value inside graphicsLayer / layout / drawWithContent,
    // deriving border color/width, scale(1f -> 0.985f), height, and smoothstep sub-layer reveals with zero recomposition.
}
```

## Copyable Implementation Prompt (English)

```text
Implement a progressive hold-to-expand card interaction in Jetpack Compose with zero recomposition during animations:
1. Hold Charge Phase (80ms grace + 420ms charge): On pointer down on non-button area, wait 80ms; if not moved past touchSlop or consumed by children, animate holdChargeAnim (Animatable 0f -> 1f over 420ms LinearEasing) while running a parallel haptic pulse loop using 8 pre-allocated progressive VibrationEffects (API 30+ PRIMITIVE_LOW_TICK scaling 0.18..0.95, API 26-29 OneShot 8..16ms / amp 35..185; pulse interval ramping linearly from 72ms down to 34ms). Simultaneously scale card to 0.985f and interpolate border color from outlineVariant to primary@0.72 and stroke width 1dp -> 1.6dp in drawWithContent. On completion, fire a completion haptic (PRIMITIVE_THUD), release holdChargeAnim back to 0f with spring(0.72, 420), and keep border blue seamless (1f) into EXPANDING. On early release/cancel, stop pulses immediately and rewind holdChargeAnim to 0f in 180ms FastOutSlowInEasing.
2. Unified Single-Axis Expansion & Direct Collapse: Drive container height and all sub-layer transitions from a single transitionProgressAnim (Animatable 0f..1f) using spring(0.86, 270) on open and direct mirror collapse spring(0.88, 310) on close without waiting for sublayers or playing progressive vibration. Derive overlapping sub-progress curves strictly in graphicsLayer/layout/draw using smoothstep: normal content alpha = 1 - smoothstep(0.00, 0.36, p), corner button morph = smoothstep(0.05, 0.85, p), header = smoothstep(0.22, 0.72, p), center panel = smoothstep(0.24, 0.82, p), neighbor cards = smoothstep(0.46, 1.00, p). Support ReducedMotion by snapping animations.
```
