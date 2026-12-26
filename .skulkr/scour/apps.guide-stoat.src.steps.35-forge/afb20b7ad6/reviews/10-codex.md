## Canceling a stencil carry can leave a second pointer session alive
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:108 (StencilPalette)
- scenario: Start carrying a stencil, Alt-Tab away and release the button in the other application, then leave the chapter without another pointer press in the original document → the blur callback opens a replacement pointer session that has no blur or Escape cancellation and is absent from the unmount cleanup set. Its document listeners can stay registered indefinitely if the original document sees no more input. Leaving the chapter should close both the carry and its release watcher.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation watcher has no unmount owner
- confidence: sure

## The chapter's Inspector URLs do not resolve to its stories
- where: apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx:51 (meta)
- scenario: Open Chapter 35's documented Forge URL `#/stoat-inspector--mixed-selection?startFill=%23fd8d3c` → the index generated from the meta title contains `boxes-inspector--mixed-selection`. The documented `stoat-inspector:index` route has the same mismatch. Both URLs should resolve to the documented Inspector views.
- evidence: read
- severity: low
- fix: docs/guide/content/35-forge.md
- size: line
- cause: story namespace diverged from chapter URLs
- confidence: sure

## Editing the last box operation can move the box out of its original container
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:52 (BoxInsert)
- scenario: Draw a box inside the entered group, leave that group, then change the box label or stroke width in Last Operation while the draw is still the last operation → insert replay passes the original parent in `ends.parent`, but BoxInsert resolves a new site from the current group and original pointer. The replacement lands on the page instead of in the group. Replay should keep the captured parent or refuse if it no longer takes an insert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: replay's pinned parent is ignored
- confidence: likely

## Add Page uses the editor's portrait default in a pageless Stoat document
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:143 (StoatEditor)
- scenario: Open a pageless Stoat file from an earlier chapter and press Add Page → with no prior page to copy, `usePages` uses its portrait paper default because Stoat supplies no `firstPage`. The added page should have the 600×300 size declared for Stoat's first page and still used by its pageless grid.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing app-specific first-page size
- confidence: sure

## The overview clips pages once a document has four standard pages
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:211 (StoatEditor)
- scenario: Use the page strip to add two pages to the starting two → the horizontal run is at least 2,400 world units wide, and the overview has only 208 CSS pixels after its fit padding. The default 10% zoom floor forces the run to at least 240 CSS pixels before padding or gaps, so the overview fails to show all the pages it claims to fit. Its fit and zoom range should accommodate the full run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default zoom floor applied to the overview fit
- confidence: sure

## Box insertion substitutes preference colors for explicit None paints
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:60 (BoxInsert)
- scenario: A caller using the documented insert style contract commits a `box` with `style: { fill: null, stroke: null }` → Stoat paints it with both preference colors. The contract defines explicit null as no paint and an omitted key as the dep's choice.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish fallback conflates None with omitted paint
- confidence: sure

## Files read

apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/sideFit.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx

<!-- done: 6 findings, files read: 21 -->
