---
'@weasel-js/core': minor
---

A render worker registers its painters from `@weasel-js/core/render-worker`, which now exports `registerNodeShape`, `refreshNodeShapes`, the painter types and `defaultDrawOne`

```ts
import { registerNodeShape, serveSceneRender } from '@weasel-js/core/render-worker';
registerNodeShape(gemPainter);
serveSceneRender();
```

<!-- entry: api -->
