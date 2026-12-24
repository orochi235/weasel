---
'@weasel-js/devtools': major
---

`createWindowPageTransport` and `createWindowPanelTransport` take no `target` window. They only ever connected within one window, so drop the argument:

```ts
createWindowPanelTransport(window); // before
createWindowPanelTransport(); // after
```

To inspect an iframe, run the panel's transport inside that frame, as the browser extension's content script does.

<!-- entry: breaking -->
