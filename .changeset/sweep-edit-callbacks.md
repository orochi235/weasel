---
'@weasel-js/ui': major
'@weasel-js/ui-input': major
---

A sweep across `SegmentedBar`, `ToggleChips` or `CheckboxGroup` segments reports through `onInput`, `onChange` and `onCancel`, and Escape puts a mixed segment back mixed

A sweep is now one edit under the kit's edit callbacks (docs/conventions.md, "Edit callbacks"). A caller that passes
only `onChange` hears the release once. The bar draws the sweep while it runs, and a cancel reports nothing. Pass
`onInput` to preview each step yourself. Given `onInput`, a cancel sends the starting value through `onInput`, then
calls `onCancel`. A sweep that began over a mixed segment cancels with `onCancel` alone, which is where a caller
holding `mixedValues` keeps them. In `'each'` mode every item takes the same three callbacks.

`sweepEdit` and `SegmentSweepEdit` are gone:

```tsx
// before
<SegmentedBar mode="multiple" sweep value={v} onChange={setV}
  sweepEdit={{ begin, commit, cancel }} />
// after: each step previews, the release commits, a cancel restores
<SegmentedBar mode="multiple" sweep value={v} mixedValues={mixed}
  onInput={preview} onChange={commit} onCancel={restore} />
```

From ui-input, `SelectionEdit` gains `commit()`, `cancel()` and `drafted(index)`, and its steps go to the spec's
`onInput` instead of `onChange`. `sweepFrom` and `soloSweepFrom` return a `SweepRun`. A press, a key or a solo
still reports through `onChange` alone.

<!-- entry: breaking fix api -->
