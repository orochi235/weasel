## An Escape-canceled stencil press leaves a release session running after the palette unmounts
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:112 (StencilPalette)
- scenario: Hold a stencil down, cancel with Escape, then unmount Stoat while the pointer is still held → the carry has already been removed from `live`, and unmount leaves the replacement session's document and window listeners attached. That session can still arm a global click suppressor when the pointer is released after unmount. The palette should tear down both sessions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked release session
- confidence: sure

## A stencil drag can suppress a different stencil's tap
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:105 (StencilPalette)
- scenario: On a touchscreen laptop, hold the mouse down on Note, then make a non-primary touch carry from Risk and release it. A touch release without a synthesized click still arms the window listener. Release the already-down mouse within 500 ms → the listener consumes Note's mouse click, so Note is never added. Suppression should apply to the carried pointer's click.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window-wide click suppression ignores pointer identity
- confidence: likely

## Holding Space on a stencil creates multiple boxes
- where: apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx:72 (StencilPalette)
- scenario: Tab to Note and hold Space past the OS repeat delay → each repeated keydown is classified as activate by `rowKey` and ingests another stencil, adding boxes and undo entries until release. One Space press should add one box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated keydowns treated as new activations
- confidence: sure

## Explicit no-paint styles fall back to the box preferences
- where: apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx:54 (BoxInsert)
- scenario: Extend the documented box-tool binding with `fill: null` for an outline-only box, or `stroke: null` for a fill-only box. The insert action forwards the explicit null per the documented `InsertStyle` contract, but the dep substitutes the preference paint. The preference should supply paint only for an omitted option.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/model.ts, apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
- size: design
- cause: nullish fallback conflates absent and explicitly disabled paint
- confidence: sure

## The sidebar starts entirely outside a phone-width chapter frame
- where: apps/guide-stoat/src/steps/31-themes/Stoat.css:78 (.stoat-body)
- scenario: Open chapter 31 in a 390px frame → the fixed 560px canvas and nonshrinking sidebar stay side by side, so the sidebar and resize control start beyond the visible frame and the reader has to pan sideways to reach them. Chapter 30 keeps the sidebar reachable below the canvas when the frame is too narrow for both.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/Panels.tsx, apps/guide-stoat/src/steps/31-themes/Stoat.tsx
- size: design
- cause: narrow-frame stacking was dropped
- confidence: sure

## Files read

apps/guide-stoat/src/steps/31-themes/ActionButton.tsx
apps/guide-stoat/src/steps/31-themes/BoxInsert.tsx
apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
apps/guide-stoat/src/steps/31-themes/Panels.tsx
apps/guide-stoat/src/steps/31-themes/Preferences.tsx
apps/guide-stoat/src/steps/31-themes/StencilPalette.tsx
apps/guide-stoat/src/steps/31-themes/Stoat.css
apps/guide-stoat/src/steps/31-themes/Stoat.fixture.tsx

<!-- done: 5 findings, files read: 8 -->
