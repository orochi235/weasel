---
"@weasel-js/core": major
---

`Scene.update` throws on a patch with no `data` key, rather than replacing the node's data with nothing.

Its patch was always typed `{ data }`; a call made without one, as `update(id, { pose })` from untyped code, now throws a `TypeError` and writes nothing. Write a pose with `setPose`:

```ts
scene.update(id, { pose });   // throws
scene.setPose(id, pose);
```

<!-- entry: breaking fix -->
