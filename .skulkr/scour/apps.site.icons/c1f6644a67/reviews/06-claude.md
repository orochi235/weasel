## Demo-updates title links swallow Cmd/Ctrl/Shift-click, so "open in new tab" navigates in place
- where: apps/site/WhatsNew.tsx:34 (WhatsNew, `title` column render)
- scenario: a reader Cmd-clicks (Ctrl-click off macOS) or Shift-clicks a demo title in the "Demo updates" table to open it in a new tab or window → `onClick` calls `e.preventDefault()` and `onSelect(d.id)` for every click, so the browser opens no new tab and the current page navigates instead. It should leave modified or non-primary clicks to the browser (`if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;`) and handle only a plain click. The sidebar's `NavLink` (apps/site/SiteNav.tsx:70) has the same handler, so the fix belongs in one shared helper.
- evidence: read
- severity: medium
- fix: apps/site/WhatsNew.tsx, apps/site/SiteNav.tsx
- size: function
- cause: unconditional preventDefault on anchor click
- confidence: sure

## Four package glyph comments describe drawings that are no longer there
- where: apps/site/icons/packages.mjs:192 (PACKAGES: quantity, simulation, symmetry, theme)
- scenario: a reader or the next glyph editor reads the comment above `quantity` ("A ruler: numbers with units."), `simulation` ("A body, the orbit it keeps, and the satellite on it."), `symmetry` ("Two halves mirrored across an axis.") or `theme` ("Light and dark halves of one disc.") → each has a second comment after it describing the drawing that actually ships (vernier calipers, a planet lit from its moon's side, a square split on its diagonal, a painter's palette). The first line of each pair is left over from the old drawing and contradicts the code under it. Delete the stale line of each pair.
- evidence: read
- severity: low
- size: line
- cause: stale comment not removed on redraw
- confidence: sure

## Files read
apps/site/WhatsNew.module.css
apps/site/WhatsNew.tsx
apps/site/canvas-kit-demo.css
apps/site/canvasBackend.ts
apps/site/colorMode.ts
apps/site/icons.gen.ts
apps/site/icons.table.ts
apps/site/icons/frame.mjs
apps/site/icons/index.mjs
apps/site/icons/kinds.mjs
apps/site/icons/packages.mjs
apps/site/icons/planet.mjs
apps/site/isoDay.ts
apps/site/main.tsx

<!-- done: 2 findings, files read: 14 -->
