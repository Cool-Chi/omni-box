# 懸浮手把拖曳排序與虛線槽位的實作參考

## 核心實作骨架 (Jetpack Compose Reference Snippet)

```kotlin
/** 以浮層邊界對照其他項目中心線, 求新的插入索引 (零分配) */
fun targetIndex(cur: Int, lefts: FloatArray, rights: FloatArray, count: Int, floatL: Float, floatR: Float): Int {
    var target = cur
    for (idx in 0 until count) {
        if (idx == cur) continue
        val c = (lefts[idx] + rights[idx]) / 2f
        if (idx < cur && floatL < c) { if (idx < target) target = idx }
        else if (idx > cur && floatR > c) { if (idx > target) target = idx }
    }
    return target
}

@Composable
fun <T> ReorderableRow(items: List<T>, id: (T) -> Long, onCommit: (List<Long>) -> Unit,
                       itemContent: @Composable (T, lifted: Boolean) -> Unit) {
    val haptic = LocalHapticFeedback.current; val scope = rememberCoroutineScope()
    var dragId by remember { mutableStateOf<Long?>(null) }
    var working by remember { mutableStateOf(items) }
    var overlayX by remember { mutableFloatStateOf(0f) }; var grab by remember { mutableFloatStateOf(0f) }
    var settling by remember { mutableStateOf(false) }
    val drop = remember { Animatable(0f) }
    val lift by animateFloatAsState(if (settling) 1f else 1.06f, spring(0.8f, 420f))

    fun finish(targetX: Float) { if (dragId == null || settling) return
        settling = true; onCommit(working.map(id))
        scope.launch {
            drop.snapTo(overlayX - targetX); overlayX = targetX
            drop.animateTo(0f, spring(0.8f, 420f, 0.5f))
            dragId = null; settling = false; drop.snapTo(0f)
        } }

    Box(Modifier.pointerInput(Unit) { awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        while (true) {
            val c = awaitPointerEvent(PointerEventPass.Initial).changes.firstOrNull { it.id == down.id }
            if (c == null || !c.pressed) { if (dragId != null) finish(/* 槽位 X */ overlayX); break }
            if (dragId != null && !settling) {
                c.consume(); overlayX = c.position.x - grab
                val cur = working.indexOfFirst { id(it) == dragId }
                // val t = targetIndex(cur, lefts, rights, n, overlayX, overlayX + dragW)
                // if (t != cur) { working = working.toMutableList().apply { add(t, removeAt(cur)) }; haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove) }
            }
        }
    } }) {
        Row { working.forEach { key(id(it)) {
            if (id(it) == dragId) DashedSlot() else itemContent(it, false) } } }
        working.firstOrNull { id(it) == dragId }?.let {
            Box(Modifier.graphicsLayer { translationX = overlayX + drop.value; scaleX = lift; scaleY = lift }
                .shadow(10.dp, RoundedCornerShape(50), clip = false)) { itemContent(it, true) }
        }
    }
}
```

## Copyable Implementation Prompt (English)

```text
Implement drag-to-reorder for a list/tab strip in Jetpack Compose with a floating item and a dashed placeholder. Start dragging on long press (tab) or on press of a six-dot handle (list item) with LongPress haptic feedback; only enable when there are at least 2 items. Maintain a state machine Idle -> Dragging -> Settling -> Idle with a working copy of the list and an optimistic committedOrder until the upstream data matches. When dragging begins, REMOVE the item from the layout flow: render a same-size dashed placeholder (fill surfaceContainerLow at 45%, dashed outline primary at 50%, dashPathEffect [12, 8] (list: [14, 10], alpha 42%), stroke 1.5dp, corner radius = pill/24dp) and draw the dragged item as a floating overlay using graphicsLayer translation only (scale 1.06 for tabs / 1.03 for list rows via spring(0.8, 420/380), shadow 10dp, 2dp primary border). Track pointers on the container with PointerEventPass.Initial and consume while dragging. Overlay position = (pointer - grabOffset) clamped to the viewport with 4dp padding. On every move compute the target index with allocation-free arrays of visual bounds: for items before the current index, if floating.left < itemCenter lower the target; for items after, if floating.right > itemCenter raise it; when the target changes, reorder the working list and give TextHandleMove haptic feedback. Other items animate to new positions with a compensation spring (dampingRatio 0.78-0.8, stiffness 380-460, initial offset = previousNaturalPosition - newNaturalPosition, clamped to +/-420px), driven by withFrameNanos and read only in the placement phase; skip compensation for the dragged item. Auto-scroll when the pointer is within min(40dp, 22% of viewport) of an edge at up to 280dp/s with speed = max * t^2 * dt (t = penetration 0..1, dt clamped to 50ms), recomputing the target after each scroll step. On release animate the overlay into the slot: offset starts at (overlay - slot) and springs to 0 with dampingRatio 0.8, stiffness 420, then clear drag state and suppress the next reflow for that item. Freeze the order/selection state while dragging. ReducedMotion: no lift scale, no springs, snap into place. Accessibility: custom accessibility actions "Move left/right" (tabs) or "Move up/down" (rows), Arrow keys on the focused handle move the item, contentDescription includes the item name, and a visible keyboard focus ring on the handle.
```
