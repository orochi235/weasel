---
'@weasel-js/labkit': major
---

A trial reads a shared setting as the lab's values hold it once they commit, even where something else put it back to where it was before the trial's write.

Breaking for an app that passes its own `over`: `LabOver.set` must now have updated `values` by the commit its call's update lands in, as a React state setter does, whether it took, changed or refused the value. From that commit on the lab reads `values` as the truth, so a store that lands a write later (an async store, a debounced setter) reads as its old value until it does, where a trial used to keep showing its own write. Move such a store's update into the same event as the call, or mirror it in React state there.

<!-- entry: fix api -->
