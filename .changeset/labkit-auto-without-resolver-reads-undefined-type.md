---
'@weasel-js/labkit': major
---

A config leaf that can be auto without a resolver is typed as possibly `undefined`, as it reads at runtime while auto.

`.auto()`, `.initial(AUTO)` and `.quote()` with no `.auto(fn)` make the leaf `T | undefined` in `ConfigOf` and the instrument's `ctx.config`; a leaf with a resolver stays `T`, in whatever order the calls come. Breaking where an instrument read such a leaf as `T`:

```ts
const config = f.schema({ count: f.number(3).initial(AUTO).quote() });
// before: compiled, and threw while auto
render: (ctx) => ctx.config.count.toFixed(0);
// after
render: (ctx) => (ctx.config.count ?? countFromData()).toFixed(0);
```

<!-- entry: breaking api fix -->
