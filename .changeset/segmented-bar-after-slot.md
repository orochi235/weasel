---
'@weasel-js/ui': minor
---

A `SegmentedBar` segment can hold a control beside its label, such as a smaller bar of its own, through the item's new `after`.

The slot draws inside the segment's pill, outside its button, one control size below the bar. A press or an arrow key inside it belongs to what it holds and never presses the segment, and a sweep never reaches into it. The bar never hides it, so show it only while the segment is on yourself:

```tsx
<SegmentedBar value={tab} onChange={setTab} items={[
  { value: 'queue', label: 'queue',
    after: tab === 'queue' && <SegmentedBar aria-label="queue mode" value={mode} onChange={setMode} items={modes} /> },
  { value: 'history', label: 'history' },
]} />
```

<!-- entry: rank=5 new api -->
