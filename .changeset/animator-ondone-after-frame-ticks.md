---
'@weasel-js/animator': major
---

An animation's `onDone` runs once every animation has ticked that frame, right after its `end` event.

It used to run inside the animation's own last tick, ahead of the frame's later ticks, so an `onDone` that reads what a later animation shows now reads that frame's value rather than the previous one. Code that relied on `onDone` running before a later animation's `onTick` in the same frame must not.

Before: `[short onDone, long onTick]` on the frame `short` ends. After: `[long onTick, end short, short onDone]`.

An animation that finished ticking and is canceled by a later callback that frame ends rather than being canceled.

<!-- entry: fix behavior breaking -->
