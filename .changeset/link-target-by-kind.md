---
'@weasel-js/path-tools': major
---

`LinkTarget` takes one anchor for `coincident` and two for `onPath`

The type is now a union told apart by `kind`, so an `onPath` target naming a single anchor no longer typechecks. Code
that builds a target with `kind` and `anchors` computed separately has to narrow on the kind first:

```ts
const target: LinkTarget = onSegment
  ? { id, at, kind: 'onPath', anchors: [a, b] }
  : { id, at, kind: 'coincident', anchors: [a] };
```

<!-- entry: breaking fix -->
