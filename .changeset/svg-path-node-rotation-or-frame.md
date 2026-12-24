---
"@weasel-js/svg": major
---

An `SvgPathNode` has a `rotation` or a `frame`, and no longer compiles with both.

Export always dropped the `rotation` of a framed path. A frame holds any turn, so put the turn in it:

```ts
const node: SvgPathNode = { kind: 'path', path, fill, stroke, frame, rotation };                    // before
const node: SvgPathNode = { kind: 'path', path, fill, stroke, frame: multiply(turnAbout, frame) }; // after
```

`SvgPathNode` is a union type rather than an interface now, so an `interface` of your own that extends it has to become a type too.

<!-- entry: breaking fix api -->
