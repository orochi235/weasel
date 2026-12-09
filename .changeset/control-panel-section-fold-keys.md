---
'@weasel-js/labkit': major
---

A `ControlPanel` section folds apart from a group of the same name: its key in `collapsed` and `onCollapse` is its label after a `#`.

A section's key is its label after a `#`, with its group's path in front inside a group; a group keeps its own path. Folds a lab remembered for sections under the old keys are no longer read, so those sections open as their schema says until folded again.

```ts
// before
collapsed={{ Advanced: true, 'look.Advanced': false }}
// after
collapsed={{ '#Advanced': true, 'look#Advanced': false }}
```

<!-- entry: breaking fix -->
