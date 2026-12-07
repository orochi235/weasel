---
'@weasel-js/react': minor
---

New `attachRef` writes a value into a caller's ref and returns what detaches it, the cleanup a callback ref returned when there is one.

A component's own callback ref returns it, so React 19 detaches the caller's ref through its cleanup:

```tsx
const setButton = useCallback((el: HTMLButtonElement | null) => {
  if (!el) return undefined;
  return attachRef(ref, el);
}, [ref]);
```

<!-- entry: api new -->
