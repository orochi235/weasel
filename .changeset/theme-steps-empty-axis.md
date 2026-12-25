---
'@weasel-js/theme': major
---

`declaredSteps` and `alwaysDeclaredSteps` list the steps `derive` gives when an axis has no values, read at that axis's default, rather than none.

Code that read an empty list as "this theme declares no steps" checks the axis instead:

```ts
const scope = { axes: { mode: { default: 'dark', values: {} } } };
alwaysDeclaredSteps({ steps: ['50', '500'] }, scope); // was [], now ['50', '500']
```

<!-- entry: breaking fix -->
