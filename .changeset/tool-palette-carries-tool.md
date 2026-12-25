---
"@weasel-js/ui": major
---

`ToolPalette` asks `carryTool` only when a button is pressed, once, and takes `carriesTool` to say which tools are carry sources.

`carryTool` may now mint ids or read live state: a `null` it answers leaves that press a click. Every enabled tool is a carry source when `carryTool` is given, so a caller that returned `null` for some tools to keep their native drag and touch scrolling names those tools with `carriesTool` instead:

```tsx
<ToolPalette carryTool={(t) => (isStencil(t) ? payloadOf(t) : null)} />                      // before
<ToolPalette carryTool={(t) => payloadOf(t)} carriesTool={(t) => isStencil(t)} />            // after
```

<!-- entry: fix breaking api -->
