---
"@weasel-js/diagram": major
---

The org chart's Department stencil is a container, so a card dropped on it goes inside and moves with it.

`ORG_STENCILS` now holds a `ContainerStencil` beside its cards, so code that reads it as `DiagramStencil[]` narrows first:

```ts
const cards: readonly DiagramStencil[] = ORG_STENCILS;                                  // before
const cards = ORG_STENCILS.filter((s): s is DiagramStencil => !('role' in s));          // after
```

<!-- entry: rank=5 breaking fix -->
