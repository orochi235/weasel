---
"@weasel-js/editor": minor
---

Snap to grid can follow each page's own grid: `usePageGrid` takes the document's `pages`, and a shape snaps to the grid of the page it lands on.

```ts
usePageGrid({ ...grid, page: pages.shown, pages: pages.placed, background });
```

Without `pages`, everything snaps to the grid of `page`, as before.

<!-- entry: fix api -->
