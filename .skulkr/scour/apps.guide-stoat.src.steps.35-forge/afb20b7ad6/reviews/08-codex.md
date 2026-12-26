## Canceling a stencil carry can leave a pointer session open after the palette unmounts

- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:112 (StencilPalette)
- scenario: Start a drag, switch windows with the pointer held, and release outside the document. The blur handler opens a second session without capture or blur handling. If the guide then unmounts while the document remains open, its cleanup only cancels tracked carries. The second session keeps its listeners and the old row until a later matching pointer event, and can still suppress a click after the palette is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked cancellation session
- confidence: sure

## Editing the last box operation can move the box to a different container

- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:52 (BoxInsert)
- scenario: Draw a box inside an entered group, exit the group, and change the draw's Label or Stroke width in Last Operation. Insert replay supplies the original group as `ends.parent`, but the custom dep picks the current container or page anew. The replacement can end up on the page instead of in the group. Replay should honor the pinned parent and decline if that parent no longer admits the insert.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ignored replay parent
- confidence: sure

## A missed pointer release can connect to the box under the returning pointer

- where: apps/guide-stoat/src/steps/35-forge/connect.ts:95 (connectAction)
- scenario: Drag from Start's connection handle, release outside the document where the dispatcher misses the release, then return over Work with the button up. The dispatcher can end the drag at that returning position with `unseenRelease` set. Connect treats it as a known drop, samples Work, and adds a link even though the pointer was released elsewhere.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: synthetic release used as drop position
- confidence: sure

## The guide's Forge URLs point to a different story title

- where: apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx:51 (meta)
- scenario: Open the chapter's example URL `#/stoat-inspector--mixed-selection?startFill=%23fd8d3c`. Forge derives `boxes-inspector--mixed-selection` from `boxes/Inspector`, so that URL cannot open Mixed Selection with the requested fill. The documented title index URL has the same mismatch.
- evidence: read
- severity: low
- fix: docs/guide/content/35-forge.md
- size: line
- cause: story title and documented routes diverged
- confidence: sure

## A short side-by-side workspace can hide the page controls behind the bottom dock

- where: apps/guide-stoat/src/steps/35-forge/Stoat.css:127 (.stoat-main)
- scenario: Use a wide but short frame, such as a 900 by 360 CSS-pixel window, and dock a toolbar at the bottom. The side-by-side workspace has less than 320 pixels of height, but its canvas stage alone is 320 pixels and cannot shrink. The page strip and tool options extend beyond the workspace and can overlap the bottom dock. The main column needs to keep those controls reachable within the dock's available height, including when the width is large enough to stay side by side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-height content without a scroll container
- confidence: likely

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

<!-- done: 5 findings, files read: 21 -->
