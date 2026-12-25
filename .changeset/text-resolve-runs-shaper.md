---
"@weasel-js/text": minor
---

`resolveRuns`, `resolveRunsInto`, and `hasOwnSmallCaps` take an optional `shaper`, so small caps are settled with the same shaper a layout given its own `opts.shaper` draws with.

Pass the shaper you give `layoutRuns` to `resolveRuns` as well:

```ts
layoutRuns(resolveRuns(runs, style, 1, shaper), { ...opts, shaper });
```

<!-- entry: api fix -->
