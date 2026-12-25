---
'@weasel-js/quantity': major
---

`retag` and `withInfinity` are typed as what their spread returns: no class methods on a retagged instance, and a literal infinity word widened

`Retagged<Q>` for a tagged `Q` is now its plain data, without function-valued or private members, since the spread copies no prototype; a plain shape such as `Tagged` comes out unchanged. `withInfinity` returns the new exported `WithInfinity<D>`, which is `D` unless `D` narrows `infinity` to a literal, where it widens to `InfinityText`.

```ts
// before: typed as Measured, so this typechecked and threw
retag(new Measured(1, 'mm'), 2).doubled();
// after: plain data
const { value, unit } = retag(new Measured(1, 'mm'), 2);
```

<!-- entry: breaking fix api -->
