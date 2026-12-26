---
"@weasel-js/cursor": major
---

`cursorPaintOps` draws what `bakeCursor` draws: an arc whose ends meet is left out of an op's path, and an op that paints nothing is left out

An op's `d` is the path as drawn, the authored string itself where nothing is left out. No op is emitted for a stroke of width 0 with no fill, or for a path that only moves. Like `bakeCursor`, `cursorPaintOps` now throws for a path outside the cursor dialect (absolute `M`, `L`, circular `A` and `Z`):

```ts
// Before: returned ops whose `d` held the unreadable path.
// Now: throws. Author the path in the dialect, as a bake already requires.
cursorPaintOps({ box: 24, hotspot: [0, 0], paths: [{ role: 'ink', d: 'M 2 2 C 4 4 6 6 8 8 Z' }] });
```

<!-- entry: breaking fix -->
