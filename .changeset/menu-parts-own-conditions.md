---
'@weasel-js/routing': major
---

Contributions to one menu each keep their own root conditions

A `showIf` or `enableIf` on the root of a `MenuDef` used to hold for every contribution to that menu id when it came
first, and for nothing when it came later. It now holds for that contribution's rows alone. `mergeMenuDefs` answers
`MergedMenuDef`s for this, whose `parts` are the contributions' schemas. `resolveMenu` and `pickMenu` take one as they
took a `MenuDef`; code that read `menu` off one asks `mergedMenuSchema`:

```ts
mergeMenuDefs(defs, tool)[0].menu;                   // before
mergedMenuSchema(mergeMenuDefs(defs, tool)[0]);      // after
```

<!-- entry: breaking api -->
