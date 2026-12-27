---
"@weasel-js/core": patch
---

`useDragGesture` opens no gesture from an `onCancel` that runs because the component unmounted

`start()` does nothing once the hook has unmounted, so every `onGestureStart` gets its `onGestureEnd`. `useDragRect` and `useDragRadial` behave the same.

<!-- entry: fix -->
