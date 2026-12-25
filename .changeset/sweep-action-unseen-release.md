---
'@weasel-js/routing': major
---

A sweep let go off the window commits at its last held point, entering no item the pointer crosses on its way back

`createSweepAction` now ends as `createSweepDrag` does when the page misses the release. A sweep that relied on reaching the point the pointer came back to gets only the items it was dragged over while held:

```ts
onEnd: (end, how) => { driver.end(how, end.unseenRelease ? undefined : end.world); } // what the action now does
```

<!-- entry: fix breaking -->
