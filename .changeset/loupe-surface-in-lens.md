---
"@weasel-js/loupe": major
"@weasel-js/hud": major
"@weasel-js/labkit": major
---

A `LoupeSurface` says where its lens shows something with a new required `inLens(p)`, so a pick in the clipped corner of a round lens takes nothing.

`LoupeModel.pick(p)` answers `null` where `inLens(p)` is false, and `sourceAt(p)` does too where the lens covers `p`. The loupes in `@weasel-js/hud` and `@weasel-js/labkit` supply it; a surface of your own answers for the outline it draws:

```ts
const surface: LoupeSurface = {
  lens: () => rect,
  // A round lens; for a square one, whether `p` is in `rect`.
  inLens: (p) => Math.hypot(p.x - center.x, p.y - center.y) <= radius,
  // …
};
```

<!-- entry: breaking fix -->
