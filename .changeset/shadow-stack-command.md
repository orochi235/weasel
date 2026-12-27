---
"@weasel-js/renderer": minor
"@weasel-js/core": minor
---

`shadowReaches` and `shadowStackCommand` build a blurred shadow of any shape the way `dropShadowCommand` builds a box's.

`shadowReaches(spread, blur)` gives how far each stacked shape reaches past the outline, largest first, and `shadowStackCommand(paths, color)` fills those shapes as one shadow that fades across the blur:

```ts
const shadow = shadowStackCommand(shadowReaches(0, 6).map((by) => outlineGrownBy(by)), '#00000080');
```

`@weasel-js/core/renderer` exports both too.

<!-- entry: api -->
