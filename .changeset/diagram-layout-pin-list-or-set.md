---
"@weasel-js/diagram": major
---

`LayoutOptions.pin` takes a list or a set of ids, no longer any iterable, so pins hold on every pass and re-plan.

An iterator is empty from its second read, and a layout reads its pins many times. Pass an array or a `Set`:

```ts
layered(graph, { pin: [...ids] });   // was: { pin: ids.values() }
```

<!-- entry: breaking fix api -->
