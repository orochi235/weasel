---
'@weasel-js/ui-input': minor
'@weasel-js/ui': minor
---

A row dragged to the edge of a scrolling list keeps the list scrolling for as long as the pointer stays there.

Every `useReorderDragList` list (`ItemList`, `DataGrid`, `ListEditor`, `EffectList`, page tabs, token fields), a
`Tree`'s row drags, and an `ItemList`'s cut drags now scroll the box they sit in while the pointer dwells within 48 px
of its edge, faster nearer the edge and at full speed past it. The innermost box that can still scroll goes first,
then the next out, then the document. A reorder never scrolls past a locked row's wall, and a cut never past where it
can go. Releasing or canceling stops the scroll and leaves it where it is.

The scroll is an engine piece any drag can run. `@weasel-js/ui-input` adds `createEdgeAutoScroll`, a frame-stepped
driver with no DOM or clock, and `EDGE_SCROLL_SPEED` (1200 px/s at full push). `@weasel-js/ui` adds
`useEdgeAutoScroll(target)`, which runs it behind `useVisibleRaf`, and `edgeScrollBoxes(el, axis)`, the scrolling
boxes around an element:

```ts
const autoScroll = useEdgeAutoScroll(listRef);
// at the drag's first move:
const boxes = edgeScrollBoxes(listRef.current, 'y');
const run = autoScroll({ boxes: () => boxes, pointer: () => last.y, onScroll: remeasure });
// on every move: run.poke(); when the drag ends: run.stop();
```

<!-- entry: rank=10 new api -->
