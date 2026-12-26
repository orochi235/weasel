---
'@weasel-js/modes': patch
---

`enterModeOn` still reaches the mode it was asked for when a listener opens another mode as the old one closes

It judges what the listener opened by its own rule: the mode asked for, or a strict mode, stays, and another soft mode is left in turn. A listener that opens a mode every time it hears normal ends in `enterMode`'s throw after a few tries.

<!-- entry: fix -->
