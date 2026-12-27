---
"@weasel-js/text-dom": major
---

`runsToDom` outside an edit raises a run with its own `fontSize` by a share of the node's size, as the canvas does.

`OverlayRunBase` has a required `fontSize`, the node's, so a base built by hand names it:

```ts
runsToDom(runs, parent, { ...DEFAULT_TEXT_STYLE, fontSize: 20 });
```

<!-- entry: fix breaking -->
