---
'@weasel-js/gestures': major
---

A pen tap and a mouse click no longer make a double click: both clicks must come from one pointer type.

`ClickMemory.last` gains a required `pointerType`. A host that writes `last` itself sets it to the
`PointerEvent.pointerType` of the click:

```ts
clicks.last = { t, clientX, clientY, pointerType: 'mouse' };
```

<!-- entry: fix breaking -->
