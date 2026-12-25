---
"@weasel-js/diagram": minor
---

An item drop can take its landing from the host, so a carried stencil outlines only the container it will join and draws no insertion bar.

`ItemDropOptions.landing(item, at, deps)` answers the container or lane the item will become a member of, or `null` for the top level; the drop then reports it as `target` and `container` with no `index`. `stencilDropParentAt(scene, stencil, at, canDropInto?)` is the rule `useStencilInsert` builds a stencil by, for a host to answer `landing` with. Without `landing`, an item drop works as before.

<!-- entry: api new -->
