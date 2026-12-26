---
"@weasel-js/ui": minor
---

A chart tile stays traced until the last pointer over it leaves, and a tile removed or refocused from inside `onTrace` no longer leaves its key traced.

`IsoTile`'s `onPointerEnter` and `onPointerLeave` now receive the pointer's `pointerId`, each pointer entering and leaving on its own, and a tile unmounting while hovered calls `onPointerLeave` once per pointer still over it. A handler taking no argument works as before.

<!-- entry: api fix -->
