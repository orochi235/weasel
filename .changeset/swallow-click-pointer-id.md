---
'@weasel-js/routing': minor
'@weasel-js/ui': patch
---

`swallowClick` and `swallowNextClick` take a `pointerId`, and swallow only the click that pointer raises

A second finger's tap is let through and the swallow stays armed for the pointer named. A click naming no pointer is still swallowed. `ToolPalette`'s carry passes its pointer.

```ts
swallowNextClick(window, { pointerId: e.pointerId });
```

<!-- entry: api fix -->
