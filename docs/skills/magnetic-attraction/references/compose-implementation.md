# 磁吸效果的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
data class MagnetTarget(val id: Any, val anchor: Offset)

class MagneticAttractorState(
    private val enterRadiusPx: Float,
    private val exitRadiusPx: Float = enterRadiusPx * 1.25f,
    private val commitThreshold: Float = 0.35f,
) {
    var activeTargetId by mutableStateOf<Any?>(null)
        private set

    fun resolveBlendedTarget(pointer: Offset, targets: List<MagnetTarget>): Pair<Offset, Float> {
        val current = targets.firstOrNull { it.id == activeTargetId }
        val currentDist = current?.let { hypot(pointer.x - it.anchor.x, pointer.y - it.anchor.y) } ?: Float.MAX_VALUE

        var best: MagnetTarget? = if (current != null && currentDist <= exitRadiusPx) current else null
        var bestDist = if (best != null) currentDist else Float.MAX_VALUE

        for (t in targets) {
            val d = hypot(pointer.x - t.anchor.x, pointer.y - t.anchor.y)
            val threshold = if (best == null) enterRadiusPx else bestDist * 0.85f
            if (d <= threshold && d < bestDist) {
                best = t
                bestDist = d
            }
        }
        activeTargetId = best?.id
        if (best == null) return pointer to 0f
        val norm = (1f - bestDist / enterRadiusPx).coerceIn(0f, 1f)
        val weight = norm.pow(1.6f)
        return lerp(pointer, best.anchor, weight) to weight
    }

    fun canCommit(weight: Float): Boolean = activeTargetId != null && weight >= commitThreshold
}

// 使用端: 於 graphicsLayer { translationX = animX.value; translationY = animY.value } 讀取
// 拖動中: val (blended, w) = state.resolveBlendedTarget(pointer, targets)
//         animX.animateTo(blended.x, spring(0.85f, 520f)); animY.animateTo(blended.y, spring(0.85f, 520f))
// 鬆手時: if (state.canCommit(lastWeight)) onCommit(state.activeTargetId!!) else onCancel()
```

## Copyable Implementation Prompt (English)

```text
Implement a magnetic attraction behavior for draggable elements and drop targets in Jetpack Compose. Compute the Euclidean distance d between the dragged element's anchor and each target anchor. Define two hysteresis radii: enterRadius (e.g., 72dp) to acquire a target and exitRadius = enterRadius * 1.25 (e.g., 90dp) to release an already-acquired target, preventing rapid switching at boundaries. When multiple targets compete, keep the current target while d <= exitRadius unless another target is strictly closer than currentDist * 0.85; otherwise pick the nearest target within enterRadius. Compute attraction weight smoothly from 0 at the edge to 1 at the center using weight = clamp(1 - d / enterRadius, 0, 1) ^ 1.6 (never snap abruptly at the boundary). Blend the target position: blended = lerp(pointerPos, targetAnchor, weight); if a "resistance then snap" feel is desired, shape the weight curve nonlinearly rather than delaying input events. Follow the blended target with a damped spring (dampingRatio 0.85, stiffness 520, visibilityThreshold 0.5) on Animatable X/Y values read ONLY inside Modifier.graphicsLayer (zero recomposition during drag). Distinguish attraction during drag from commit on release: only commit placement when the gesture ends normally (not cancelled) with an active target and weight >= 0.35; if dragged outside or cancelled, restore 1:1 pointer control or return cleanly without committing. Do not make stationary action buttons chase the pointer unless explicitly required. ReducedMotion: snapTo(blended) instead of spring animation while keeping target highlight feedback. Accessibility: provide keyboard/semantic move-to-target actions so users can place items without pointer dragging.
```
