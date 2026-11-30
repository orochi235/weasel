---
'@weasel-js/labkit': major
---

A loupe of your own reports itself to the lab's `LabLoupeSwitch`, since a trial's `LoupeSwitch` no longer has `mount`.

The lab holds one switch for every trial, provided as `LabLoupeSwitchContext`; each trial's Loupe toggle is its `on`. `mount(sample?)` reports a loupe mounted, with how its eyedropper reads a color at a client point, and returns the function that reports it gone. `LoupeSwitch` gains `mounted` and `sample` in its place.

```tsx
// before
const loupeSwitch = useContext(LoupeSwitchContext);
useEffect(() => loupeSwitch?.mount(), [loupeSwitch]);
// after
const lab = useContext(LabLoupeSwitchContext);
useEffect(() => lab?.mount((client) => colorAt(client)), [lab]);
```

<!-- entry: breaking api -->
