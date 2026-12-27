---
"@weasel-js/diagram": major
---

`ContainerStencil` is a union on `role`, so a plain container given `lanes` or `axis`, which it ignored, no longer type-checks.

The two members are exported as `PlainContainerStencil` and `PoolStencil`, over `ContainerStencilFields`. A stencil that means to have lanes is a pool, and one that does not drops the fields:

```ts
{ id: 'board', label: 'Board', role: 'container', lanes: ['To do'], size }  // before
{ id: 'board', label: 'Board', role: 'pool', lanes: ['To do'], size }       // after
```

Code that builds a stencil from a computed role branches on it.

<!-- entry: breaking api fix -->
