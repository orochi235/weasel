---
"@weasel-js/geom": major
"@weasel-js/core": major
---

`pathCommandCoordCount` and `PATH_CMD_LENGTHS` type an undeclared opcode as `undefined`.

A byte read from a command stream now has to be checked before its count is used; a `PathCommandCode` such as `PATH_C` still gives a `number` from `pathCommandCoordCount`:

```ts
const count = pathCommandCoordCount(bytes[i]);
if (count === undefined) throw new Error(`unknown path command ${bytes[i]}`);
```

<!-- entry: rank=0 breaking fix -->
