## Capability selectors accept two tests and silently discard one
- where: packages/routing/src/eligibility/rule.ts:13 (Selector)
- scenario: Set capability to { in: ['scene.edit'], not: 'anchors.edit' }, which typechecks. In a mode allowing both tags, evaluation passes because checkCapability takes only the in branch. The exclusivity prover instead reads not and can suppress a conflict with a binding requiring anchors.edit. The type should reject a selector that combines these alternatives.
- evidence: read
- severity: medium
- fix: packages/routing/src/eligibility/rule.ts, packages/routing/src/eligibility/exclusive.ts
- size: design
- cause: overlapping capability variants and inconsistent branch order
- confidence: sure

## Mode selectors accept two alternatives and silently ignore the inclusion list
- where: packages/routing/src/eligibility/rule.ts:12 (Selector)
- scenario: A binding can declare mode: { in: ['normal', 'draw'], not: 'draw' } to limit it to normal mode. This typechecks, but checkMode returns true in any mode except draw, including a separate presentation mode. The type should reject the mixed shape and require a conjunction of two leaves.
- evidence: read
- severity: low
- fix: packages/routing/src/eligibility/rule.ts
- size: design
- cause: overlapping mode variants
- confidence: sure

## Reading a pointer exposes writable store state
- where: packages/routing/src/ambient/PointerContext.tsx:47 (createPointerStore)
- scenario: A consumer obtains a point from usePointerPosition or getDropPoint and offsets it to place a pasted object. Assigning position.world.x or position.viewId typechecks and changes the shared snapshot with no version bump or subscriber notification. Publishing the mutated position back also compares it to itself and does not notify. Store snapshots should be typed readonly through their nested coordinates.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: mutable external store snapshot
- confidence: sure

## Canvas coordinate conversion leaves ancestor scaling in SVG pointer coordinates
- where: packages/routing/src/viewport/clientToCanvas.ts:21 (layoutBoxOf)
- scenario: An inline SVG with a 200 CSS-pixel viewport sits inside a scale(2) wrapper. The helper explicitly documents SVG support, but SVGSVGElement has no offsetWidth or offsetHeight, so shownLayoutOf returns scale 1. A pointer 100 client pixels from the left maps to x=100 instead of x=50, and the content width reports 400 instead of 200.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/clientToCanvas.ts, packages/gestures/src/ui/clientScale.ts
- size: function
- cause: layout scale relies on HTML offset dimensions
- confidence: sure

## Element size includes space occupied by classic scrollbars
- where: packages/routing/src/viewport/useElementSize.ts:41 (elementSizeStore)
- scenario: Observe a 300px-wide overflow:auto div without padding or borders on a browser with classic scrollbars. When content becomes tall enough to add a 15px vertical scrollbar, ResizeObserver reports the content box shrinking to 285px. The hook discards the entry and remeasures the unchanged 300px border box, leaving consumers laid out to the wrong width.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/useElementSize.ts, packages/routing/src/viewport/clientToCanvas.ts
- size: function
- cause: border-box subtraction omits scrollbar space
- confidence: sure

## Element size loses track of a ref attached by a child-only commit
- where: packages/routing/src/viewport/useElementSize.ts:54 (elementSizeStore)
- scenario: A parent passes its ref to a child that renders its host only after a local state update, as with a lazy or conditional panel. The first subscription sees null and never installs an observer. When the child attaches the ref without rerendering the parent, the parent's layout effect does not run and the hook can report unmeasured indefinitely. The API promises to follow the element the ref comes to hold but supplies no attachment notification.
- evidence: read
- severity: medium
- fix: packages/routing/src/viewport/useElementSize.ts
- size: design
- cause: ref changes are checked only on hook-owner commits
- confidence: sure

## Selection click documentation gives the wrong mode and range order
- where: packages/routing/src/vocabulary.ts:47 (SelectionApi.applyClick)
- scenario: A consumer following the documented multi mode gets a type error because SelectionMode calls it multiple. With multiple selected and no between callback, the docs also say the range walks the selection's own order. The editing implementation actually walks the configured order or scene paint order and can select items absent from the current selection.
- evidence: read
- severity: low
- fix: packages/routing/src/vocabulary.ts
- size: line
- cause: stale selection API documentation
- confidence: sure

## Files read

packages/routing/src/ambient/PointerContext.tsx
packages/routing/src/ambient/SelectionContext.tsx
packages/routing/src/dlog.ts
packages/routing/src/eligibility/deviceProfile.ts
packages/routing/src/eligibility/exclusive.ts
packages/routing/src/eligibility/index.ts
packages/routing/src/eligibility/rule.ts
packages/routing/src/eligibility/rule.typetest.ts
packages/routing/src/eligibility/ruleCtx.ts
packages/routing/src/index.ts
packages/routing/src/ingestion/ingestItems.ts
packages/routing/src/internal.ts
packages/routing/src/kitSettings.ts
packages/routing/src/pbt.fixture.ts
packages/routing/src/react.ts
packages/routing/src/testing/registerAction.tsx
packages/routing/src/viewport/clientToCanvas.ts
packages/routing/src/viewport/useElementSize.ts
packages/routing/src/vocabulary.ts

<!-- done: 7 findings, files read: 19 -->
