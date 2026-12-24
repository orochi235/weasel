---
'@weasel-js/ui': minor
---

`DataGrid` takes `pressExpands`: pressing an expandable row toggles its detail, as its disclosure button does.

Off by default. A click on the row, or Enter or Space while it has focus, toggles that row and leaves the others as they are. A row with nothing to expand takes no focus and leaves its keys to the page. Use it in place of an `onRowClick` that edits `expandedIds`:

```tsx
<DataGrid rows={rows} columns={columns} renderDetail={detail} pressExpands />
```

<!-- entry: api new -->
