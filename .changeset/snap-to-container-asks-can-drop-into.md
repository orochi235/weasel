---
'@weasel-js/editing': major
---

`snapToContainer` drops only into a container that takes the nodes

A target that is hidden, locked, or turned away by `canDropInto` is passed over, on a move and on an Alt-drag clone. With no `canDropInto` dep a group takes drops and a mark takes none, so snapping into a mark needs one:

```ts
useDepSource('canDropInto', () => (parent) => isBin(parent));
```

<!-- entry: breaking fix -->
