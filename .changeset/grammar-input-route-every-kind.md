---
"@weasel-js/gestures": major
---

`inputRouteOf` gives a route for every event a route matches: a pinch, a hover, a held key, a drop, a carry, and a paste, and none for a multi-touch gesture's end.

It answers `null` exactly when no untargeted route matches the event, and otherwise a route whose spec matches it. Code that relied on `null` to skip hovers, held keys, or arriving content now has to skip them itself:

```ts
const route = inputRouteOf(event);
if (!route || route.gesture === 'hover') return; // hovers now have a route
```

<!-- entry: breaking fix -->
