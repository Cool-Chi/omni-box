---
name: drag-to-reorder
description: '長按手把使項目脫離佈局流升起 (1.03f/1.06f 縮放 + 陰影邊框), 原位留下虛線槽位, 每幀依中心線計算落點索引讓其他項目彈簧讓位, 含邊緣自動捲動與無障礙上下/左右移動.'
---

# Drag-to-Reorder | 懸浮手把拖曳排序與虛線槽位

> 來源: `ExpandingChecklistTabBar.kt` (水平頁籤拖曳完整實作), `CapsuleComponents.kt` (列表項視覺: `isFloatingDragged`, `DashedCapsuleEmptySlot`, 拖曳手把與無障礙).
> 列表項的拖曳控制器不在讀取範圍內, 下方以頁籤實作為準, 列表項採同一狀態機 (軸向改為垂直).

## 核心作用與適用場景

- **變化起點**: 長按頁籤 / 按下列表項的六點手把.
- **操作落點**: 手指位置; 浮層跟隨手指, 槽位停在"目前落點索引".
- **誰跟著回應**: 其餘項目依新順序彈簧位移讓位; 浮層放開後彈簧落入槽位.
- **周圍是否讓位**: 是, 位移補償 `TabReflowAnim` / `ItemReflowAnim`.
- 適用: 頁籤, 清單項目, 卡片, 圖示網格的手動排序.

## 狀態機與物理參數規範 (Mathematical & Physics Specs)

| 項目 | 數值 / 公式 |
| :--- | :--- |
| 狀態 | `Idle → Dragging(draggedId, workingList) → Settling(isSettlingDrop) → Idle`; 另有 `committedOrderIds` 樂觀提交, 待上游資料同步後清除 |
| 觸發 | 頁籤: 系統長按逾時 (`longPressTimeoutMillis`)+ `LongPress` 觸覺; 僅 `size > 1` 可排序 |
| 升起縮放 | 頁籤浮層 `FLOATING_TAG_LIFT_SCALE = 1.06f` (`spring(0.8f, 420f)`, 放開時回 1f)× 選取縮放 `1.08f`; 列表項浮層 `1.03f` (`spring(0.8f, 380f)`) |
| 浮層視覺 | 頁籤: `shadow(10.dp)` + `2.dp` 主色邊框; 列表項: `shadowElevation = 14.dp` + `shadow(10.dp, RoundedCornerShape(24.dp))` + `2.dp` 主色邊框 |
| 虛線槽位 | 頁籤 `DashedTabEmptySlot`: 填色 `surfaceContainerLow@0.45`, 虛線 `primary@0.50`, `dashPathEffect([12f, 8f])`, 線寬 `1.5.dp`, 最小 `48×40.dp`; 列表項 `DashedCapsuleEmptySlot`: 虛線 `primary@0.42`, `[14f, 10f]`, 圓角 `24.dp` |
| 浮層座標 | `dragOverlayX = (pointerX − grabOffsetX).coerceIn(4.dp, viewportW − dragW − 4.dp)`; `grabOffsetX = pointerX − itemLeftInViewport` (夾在 `0..width`) |
| 落點索引 | 浮層左緣 `L`, 右緣 `R` (換算到 layout 座標: `+ scroll − startSpacer`); 對 `idx < cur`: `L < itemCenter` → `target = min(target, idx)`; 對 `idx > cur`: `R > itemCenter` → `target = max(target, idx)`; 每次變動 `TextHandleMove` 觸覺 |
| 讓位彈簧 | 頁籤 `spring(0.78f, 460f)` (偏移夾 `±420f`); 列表 `spring(0.8f, 380f)` |
| 放開落位 | `dropOffsetAnim` 起點 = `浮層X − 目標槽X`, `spring(dampingRatio = 0.8f, stiffness = 420f, visibilityThreshold = 0.5f)` → 0; 完成後 `suppressNextReflowFor(id)` 避免二次補間 |
| 邊緣自動捲動 | 邊緣區 `min(40.dp, viewport × 0.22)`; 最大速度 `280.dp/s`; `速度 = max × t² × dt`, `t = 滲入邊緣比例 (0..1)`; `dt` 夾 `0..0.05s`; 逐幀 `withFrameNanos`; 捲動後重算落點 |
| 順序凍結 | 拖曳/落位/樂觀提交期間 `isOrderFrozen`: 選取分數改為 0/1 硬值, 避免與 Pager 位置相互干擾 |
| 無障礙 | 頁籤自訂動作 `move left / move right`; 列表手把 `DirectionUp/Down` 鍵 + 自訂動作 `move up / move down`; `contentDescription` 含項目名稱 |
| ReducedMotion | 不升起縮放, 不補償, 落位 `snapTo(0)` |

## 零重組與渲染管線設計 (Zero-Recomposition Pipeline)

1. **拖曳項從佈局流抽離**: `Layout` 中該位置換成同尺寸 `DashedEmptySlot`, 浮層另以疊加的 `Box.graphicsLayer { translationX = overlayX + dropOffset }` 繪製, **手指移動只改 GraphicsLayer 平移**, 不觸發重量測.
2. **手勢走 `PointerEventPass.Initial`**: 容器層攔截並 `consume()`, 不與子項的點擊/捲動衝突; 長按判定在子項, 拖曳追蹤在容器.
3. **落點計算用預配置陣列** (`visualLefts/visualRights`), 每次 pointer move 零分配; 只有 `workingList` 真的換序才寫 state.
4. **讓位位移只在 placement 讀 `reflowFrameNanos`**.
5. **自動捲動在 `withFrameNanos` 協程**, 不佔用 pointer 事件迴圈.

## 進階參考

- [Jetpack Compose 實作骨架與英文實作提示](references/compose-implementation.md)
