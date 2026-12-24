---
"@weasel-js/renderer": major
---

`resolveStrokeLengths` returns its command typed with the plain numbers it wrote

The result used to be typed as the command passed in, so a caller whose type said `width: { px: number }` could read `.px` from what was already a number. Its stroke is now a `ResolvedCommandStroke`: `width` and marker sizes (`ResolvedMarkerRef`) are plain numbers, and `dash` and `dashOffset` have their general types. What it returns at run time is the same.

Code that declared the result as its own narrower command type has to drop that annotation:

```ts
const { cmd }: { cmd: MyPxCommand } = resolveStrokeLengths(m, command); // before
const { cmd } = resolveStrokeLengths(m, command);                       // after
```

<!-- entry: breaking fix -->
