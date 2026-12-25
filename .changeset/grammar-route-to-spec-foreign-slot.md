---
"@weasel-js/gestures": major
---

`routeToSpec` throws on a route that fills a slot its gesture lacks, such as `held` on a click, rather than returning a spec that matches more than the route says.

A hand-built `ParsedRoute` with `held` on anything but `hover`, an `arg` on a gesture whose descriptor has none, or a `target` on a targetless gesture now throws. Leave the slot `undefined`:

```ts
routeToSpec({ phases, gesture: 'click', arg: undefined, target: '*', modifiers: {} }); // no `held`
```

<!-- entry: breaking fix -->
