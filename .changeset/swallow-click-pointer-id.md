---
"@weasel-js/routing": minor
"@weasel-js/ui": patch
---

`swallowNextClick` and `swallowClick` take a `pointerId`, so a drag's release swallows only its own pointer's click and another finger's tap still lands.

A click that names no pointer (a plain `MouseEvent`, or `pointerId` -1) is swallowed as before. `ToolPalette`'s carry passes its pointer.

```ts
swallowNextClick(window, { pointerId: e.pointerId });
```

<!-- entry: api fix -->
