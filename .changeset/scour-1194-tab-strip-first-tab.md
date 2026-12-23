---
'@weasel-js/prefs': major
'@weasel-js/ui': patch
'@weasel-js/labkit': patch
---

A strip of tabs keeps its open tab when the first tab hides, whatever hidden settings sit between the tabs.

Each run of tabs `prefTabRuns` returns now says its `first` tab, drawn or not, which is what to key the strip by. `isTab` is asked of every item, the undrawn ones included, so one that takes only what `draws` narrows to has to take the rest:

```ts
// before
prefTabRuns(items, (item) => item.as === 'tab', (item): item is Item => item !== undefined);
// after
prefTabRuns(items, (item) => item?.as === 'tab', (item): item is Item => item !== undefined);
```

`PrefTabRun<T, U>` takes the type of the drawn items second.

<!-- entry: fix breaking api -->
