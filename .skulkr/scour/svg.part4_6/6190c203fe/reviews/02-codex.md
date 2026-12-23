## Fit bounds copy the sibling list for every child
- where: packages/svg/src/unpackFiles.ts:57 (treeBounds)
- scenario: Drop a vector map exported as a group with 30,000 sibling paths → indexing the drafts copies roughly 450 million child references synchronously before insertion. Each child only needs to be added to its parent's list once.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpackFiles.ts
- size: function
- cause: repeated copying of the growing child array
- confidence: sure

## Percent-encoded local use references lose their instances
- where: packages/svg/src/use.ts:61 (parseUse)
- scenario: Import an SVG with a path named `café` and `<use href="#caf%C3%A9"/>` → lookup searches for the literal percent escapes, warns that the document does not define the target, and omits the instance. The fragment identifies the element with the decoded ID.
- evidence: read
- severity: low
- fix: packages/svg/src/use.ts
- size: function
- cause: URL fragment passed directly to ID lookup
- confidence: sure

## Hidden use targets can exhaust the budget and suppress visible instances
- where: packages/svg/src/use.ts:80 (parseUse)
- scenario: Parse an SVG that still contains many instances of a complex definition whose root group was turned off with `display="none"`. With default options each call debits the entire target subtree before `readChild` skips the group. Once those debits exhaust the budget, a later visible icon instance disappears even though the hidden instances drew nothing.
- evidence: read
- severity: medium
- fix: packages/svg/src/use.ts, packages/svg/src/parse.ts
- size: function
- cause: budget charged before the ordinary target visibility gate
- confidence: sure

## A to-only radius animation loses the radius implied by its other axis
- where: packages/svg/src/underlyingValue.ts:25 (underlyingValueOf)
- scenario: Import `<rect width="80" height="40" rx="6"><animate attributeName="ry" to="14" dur="1s"/></rect>` → static lowering uses 6 for both radii, but the underlying animation lookup returns null for omitted `ry`. SMIL drops the animation instead of starting at 6 and moving to 14. The same inconsistency affects ellipses with one explicit radius.
- evidence: read
- severity: medium
- fix: packages/svg/src/underlyingValue.ts, packages/svg/src/lowerLeaf.ts
- size: function
- cause: underlying lookup bypasses the shape's auto-radius resolution
- confidence: sure

## Paint-order reports a loss when the stroke is invisible
- where: packages/svg/src/unreadProperties.ts:27 (paintsInOrder)
- scenario: Import a filled rect with `stroke="blue" stroke-width="0" paint-order="stroke"` → the predicate counts the stroke as painted and warns that reordering was lost even though zero width gives no stroke to reorder.
- evidence: read
- severity: low
- fix: packages/svg/src/unreadProperties.ts
- size: function
- cause: paint presence inferred solely from the stroke color
- confidence: sure

## Warmup reports only the first failed outline face in a text node
- where: packages/svg/src/warm.ts:100 (loadOutlinesOf)
- scenario: Warm a mixed-font text node for outline export with a diagnostic sink and two registered outline loaders that fail. The text loader waits for both failures, but the post-load check emits a diagnostic for only the first family. Atlas warmup can still resolve because outline load failure is returned as a status, so it does not supply the missing diagnostic.
- evidence: read
- severity: low
- fix: packages/svg/src/warm.ts
- size: function
- cause: one rejection selected with find for a multi-face load
- confidence: sure

## A to-only shape animation can start from a CSS length the shape rejected
- where: packages/svg/src/underlyingValue.ts:36 (ownValueOf)
- scenario: Import `<rect x="10" style="x:40" width="80" height="40"><animate attributeName="x" to="60" dur="1s"/></rect>` → static geometry rejects the nonzero unitless CSS length and takes the attribute at 10. The animation's underlying lookup takes the cascaded string 40, which its attribute length reader accepts, so the shape jumps to 40 at animation start.
- evidence: read
- severity: medium
- fix: packages/svg/src/underlyingValue.ts, packages/svg/src/cssGeometry.ts
- size: function
- cause: animation lookup bypasses geometry declaration validation
- confidence: sure

## Files read

packages/svg/src/underlyingValue.ts
packages/svg/src/unpack.ts
packages/svg/src/unpackFiles.ts
packages/svg/src/unreadProperties.ts
packages/svg/src/use.ts
packages/svg/src/useInstances.ts
packages/svg/src/userScale.ts
packages/svg/src/viewBox.ts
packages/svg/src/viewportUnits.ts
packages/svg/src/warm.ts

<!-- done: 7 findings, files read: 10 -->
