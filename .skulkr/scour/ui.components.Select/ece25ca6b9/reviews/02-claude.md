## A stacked `width='fit'` Select still fills a block or stretching parent
- where: packages/ui/src/components/Select/Select.module.css:3 (`.row.fit .trigger`), :7 (`.trigger { width: 100% }`)
- scenario: `<div><Select label="Color" width="fit" options={…} /></div>` (default column orientation) in an ordinary block container, or in a flex column with the default `align-items: stretch` (a form column). The root is `f.field`/`f.control`/`f.fit`: `display: flex` with `width: auto`, which in block flow or a stretching flex column takes the container's full width. `.fit`'s `align-items: flex-start` is meant to keep the frame at its own width inside that root, but `.trigger` sets `width: 100%`, and only `orientation='row'` resets it (`.row.fit .trigger { width: auto }`). So the trigger spans the whole container, and the `width='fit'` sizer only sets a minimum: the trigger does not size to its widest option as the prop promises. The repo's own fit browser test wraps the Select in `display: inline-block` to get a fitted trigger, which hides this. It should be `width: auto` under `.fit` in either orientation.
- evidence: read (Field.module.css `.field`, `.control`, `.fit`; Select.module.css; Select.fit.browser.test.tsx wrapper)
- severity: medium
- fix: packages/ui/src/components/Select/Select.module.css
- size: line
- cause: trigger width reset only for row orientation
- confidence: likely

## A `children` list re-arms AlignOverTrigger's pass cap on every parent render
- where: packages/ui/src/components/Select/alignOverTrigger.tsx:59 (AlignOverTrigger layout effect), packages/ui/src/components/Select/Select.tsx:233 (`content={options ?? children}`)
- scenario: a children-form Select (`<Select><SelectItem…/></Select>`) or one given an inline `options={[…]}` literal, open with `popup='over'`, whose parent re-renders often (a live readout or animation driving state). Each parent render passes a new `children`/array identity, so `measured.current !== content` sets `passes.current = 0` again. The cap (`passes.current > 3`) exists so that a list whose own placement changes its measurement stops renegotiating. Because it resets on every parent render, such a list keeps calling `onMeasure`, and so re-rendering and moving, for as long as the parent keeps rendering. Identity is the wrong test for "the rows changed".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Select/alignOverTrigger.tsx, packages/ui/src/components/Select/Select.tsx
- size: function
- cause: content change detected by reference identity
- confidence: likely

## Files read
packages/ui/src/components/Select/Select.fontOptions.stories.module.css
packages/ui/src/components/Select/Select.fontOptions.stories.tsx
packages/ui/src/components/Select/Select.module.css
packages/ui/src/components/Select/Select.stories.module.css
packages/ui/src/components/Select/Select.stories.tsx
packages/ui/src/components/Select/Select.tsx
packages/ui/src/components/Select/alignOverTrigger.tsx
packages/ui/src/components/Select/index.ts
packages/ui/src/components/Select/listbox.module.css
packages/ui/src/components/Select/optionLabels.tsx
packages/ui/src/components/Select/selectItem.tsx

<!-- done: 2 findings, files read: 11 -->
