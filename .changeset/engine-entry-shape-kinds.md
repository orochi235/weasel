---
'@weasel-js/core': major
---

`@weasel-js/core/engine` no longer exports the 2D shape kinds and icon names; import them from `@weasel-js/core`, which still does.

These are `SHAPE_KINDS`, `KIT_SHAPE_KINDS`, `shapeKindInfo`, `shapeKindsWhere`, and `kitShapeKindsOf`, and the types `ShapeKind`, `ShapeKindDescriptor`, `ShapeKindsWhere`, `KitInsertShape`, `BuiltinShapeToolId`, and `CoreIconName`. They were there only because a resolved insert preview's `shape` was typed by them, and it is a `string` now.

```ts
// before
import { shapeKindInfo } from '@weasel-js/core/engine';
// after
import { shapeKindInfo } from '@weasel-js/core';
```

<!-- entry: breaking api -->
