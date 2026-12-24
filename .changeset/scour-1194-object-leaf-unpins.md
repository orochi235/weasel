---
'@weasel-js/labkit': major
---

A lab setting whose value is an object goes back to auto from its reset, and from `AUTO` written at its path.

`applyConfigWrite` takes the resolved schema first, and unpins a path by whether the schema has a leaf there rather than by the value it holds:

```ts
// before
applyConfigWrite(config, autoPaths, path, value);
// after
applyConfigWrite(resolveConfigSchema(schema), config, autoPaths, path, value);
```

`AUTO` written at a group, or where the schema has nothing, changes nothing.

<!-- entry: fix breaking -->
