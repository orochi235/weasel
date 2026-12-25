---
'@weasel-js/ui-input': major
---

A whole-value `Edit`'s `cancel(undefined)` puts back `undefined`, as `commit(undefined)` keeps it; `cancel()` with no argument still puts back where the edit began.

Code that passed `undefined` to mean "nothing to put back" now previews `undefined` on a whole-value edit. Call `cancel()` with no argument instead:

```ts
// before
edit.cancel(restore());
// after
const value = restore();
if (value === undefined) edit.cancel();
else edit.cancel(value);
```

<!-- entry: breaking fix -->
