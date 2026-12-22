---
'@weasel-js/gestures': minor
'@weasel-js/routing': minor
---

A wheel's `InputEvent` and an action's `params` carry `deltaMode`, the unit the browser counted the wheel in.

`deltaX` and `deltaY` stay in px; `deltaMode` is `WheelEvent`'s 0 for pixels, 1 for lines, 2 for pages, so an action can count a mouse's notches exactly where Firefox reports them in lines, several to an event.

<!-- entry: api -->
