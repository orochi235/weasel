---
'@weasel-js/renderer': minor
---

A registered paint kind can declare `screenAnchored: true` when its shader reads the screen position, so a retained group painting with it is drawn again through a pan rather than moved.

```ts
registerPaintDrawKind({ id: 'app-stripes', screenAnchored: true, bind, programs });
```

<!-- entry: api fix -->
