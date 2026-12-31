---
"@weasel-js/core": major
"@weasel-js/diagram": minor
"@weasel-js/editing": minor
"@weasel-js/routing": major
---

`canDropInto` is asked about nodes that do not exist yet, so a full container refuses a duplicate, clone, paste, or insert.

```ts
useDepSource('canDropInto', () => (parent, ids, leaving = [], arriving = []) =>
  countIn(parent) - leaving.length + ids.length + arriving.length <= 4 || { refuse: 'The lane is full' });
```

`canDropInto` takes a fourth argument, `arriving`: the nodes an edit would add, each `{ kind?, data? }` (`ArrivingNode`). A rule that counts only `ids` keeps letting them in.

**Breaking:** a `DropRefusal` now stops an insert or a paste, where it used to land on the page or at the top of the tree instead; `false` still passes over the container. `insertSite` answers such a site as `refused`, with the `refusal`. Duplicate and Transform Again are disabled with the container's reason, an insert's or a clone's drag draws it, and a paste or a click that places a shape reports it through the new `reportRefusal`. A `Refusal`'s `action` is now just an `id` and a `label`.

New in core: `copyRefusal`, `ArrivingNode`, `ContainerRefusal`, `InsertSiteOptions.arriving`, and `PasteCtx.onRefuse`. In diagram, `canReparent` is told of `arriving` too, a stencil dropped on a container that refuses it is not inserted, and `diagramDropAt` and `stencilDropAt` answer the reason.

<!-- entry: breaking api fix -->
