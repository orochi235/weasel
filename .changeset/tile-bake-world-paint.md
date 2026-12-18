---
'@weasel-js/renderer': minor
'@weasel-js/core': minor
---

A gradient or pattern placed in world units draws in a tiled layer where it draws live, rather than starting over in each tile.

`RendererTiles.bake` and `begin` take the content's world-to-texel matrix as a last argument, `view`, which places those paints. A caller that bakes world-unit paints itself passes it:

```ts
renderer.tiles.bake([{ kind: 'group', transform: toTexels, children }], size, toTexels);
```

<!-- entry: fix api visual -->
