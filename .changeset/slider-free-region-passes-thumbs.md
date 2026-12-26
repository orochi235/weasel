---
'@weasel-js/ui': major
---

A dragged region on a free `Slider` passes other thumbs, as a free thumb does, instead of stopping at its outer neighbors

A region that should stop at its neighbors takes `constraint: 'ordered'`, or `bounds` on its thumbs:

```tsx
<Slider thumbs={thumbs} regionDrag constraint="ordered" … />
```

<!-- entry: breaking fix behavior -->
